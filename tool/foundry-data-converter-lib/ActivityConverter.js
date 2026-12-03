import {ConverterUtil} from "./ConverterUtil.js";
import {NameIdGenerator} from "./NameIdGenerator.js";
import {HtmlConverterPostProcessor} from "./HtmlConverterPostProcess.js";

class _ActivitiesPreProcessor {
	static _RE_INLINE_ACTIVITY = /(?<prefix>\[\[(?:lookup\b|\/save\b)[^\]]*?\bactivity=)(?:(?<quote>["'])(?<idQuoted>[^"']+)\k<quote>|(?<idBare>[^\s\]]+))/gi;

	static getActivities (json) {
		const activities = foundry.utils.duplicate(Object.values(json.system.activities));

		const idToCntUsed = this._getIdToCnt({effects: json.effects, activities});

		if (!Object.keys(idToCntUsed).length) return activities;

		const nameIdGenerator = new NameIdGenerator({name: json.name});

		this._mutIds({activities, effects: json.effects, idToCntUsed, nameIdGenerator});

		return activities;
	}

	static _getIdToCnt ({effects, activities}) {
		const idToCntUsed = {};
		const activityIds = new Set(activities.map(activity => activity._id));

		(effects || [])
			.forEach(effect => (
				effect.system?.rider?.activities
					?.forEach(id => {
						if (!activityIds.has(id)) throw new Error(`Could not find rider activity "${id}" referenced by effect "${effect.name}"!`);

						idToCntUsed[id] = (idToCntUsed[id] || 0) + 1;
					})
			));

		const walker = MiscUtil.getWalker({isNoModification: true});

		activities
			.forEach(activity => {
				activity.effects
					?.forEach(effRef => {
						effRef.riders?.activity
							?.forEach(activityId => {
								idToCntUsed[activityId] = (idToCntUsed[activityId] || 0) + 1;
							});
					});

				if (activity.activity?.id) {
					const activityId = activity.activity.id;
					idToCntUsed[activityId] = (idToCntUsed[activityId] || 0) + 1;
				}

				walker.walk(activity, {string: str => {
					[...str.matchAll(this._RE_INLINE_ACTIVITY)]
						.forEach(m => {
							const activityId = m.groups.idQuoted || m.groups.idBare;

							if (!activityIds.has(activityId)) throw new Error(`Could not find activity "${activityId}" referenced by inline tag "${m[0]}"!`);

							idToCntUsed[activityId] = (idToCntUsed[activityId] || 0) + 1;
						});
				}});
			});

		return idToCntUsed;
	}

	static _mutIds ({effects, activities, idToCntUsed, nameIdGenerator}) {
		const idToHumanId = Object.fromEntries(
			Object.keys(idToCntUsed)
				.map(id => [id, nameIdGenerator.getNextId()]),
		);

		(effects || [])
			.forEach(effect => {
				if (!effect.system?.rider?.activities?.length) return;

				effect.system.rider.activities = effect.system.rider.activities.map(id => ({foundryId: idToHumanId[id]}));
			});

		activities
			.forEach(activity => {
				activity.effects
					?.forEach(effRef => {
						if (!effRef.riders?.activity?.length) return;

						effRef.riders.activity = effRef.riders.activity
							.map(id => ({foundryId: idToHumanId[id]}));
					});

				if (activity.activity?.id) {
					activity.activity = {foundryId: idToHumanId[activity.activity.id]};
				}

				if (idToHumanId[activity._id]) activity.foundryId = idToHumanId[activity._id];
			});

		const walker = MiscUtil.getWalker();
		activities
			.forEach((activity, ix) => {
				activities[ix] = walker.walk(activity, {string: str => {
					return str.replace(this._RE_INLINE_ACTIVITY, (...m) => {
						const {prefix, quote, idQuoted, idBare} = m.at(-1);

						const activityId = idQuoted || idBare;
						return `${prefix}${quote || ""}${idToHumanId[activityId] || activityId}${quote || ""}`;
					});
				}});
			});
	}
}

export class ActivityConverter {
	static _ActivityConverterState = class {
		constructor ({nameIdGeneratorEffects}) {
			this._nameIdGeneratorEffects = nameIdGeneratorEffects;
		}

		getNextEffectId () { return this._nameIdGeneratorEffects.getNextId(); }
	};

	static getActivities (
		{
			logger,
			json,
			nameIdGeneratorEffects,
			getHtmlEntries = null,
			foundryIdToConsumptionTarget = null,
			foundryIdToSpellInfo = null,
			foundryIdToMonsterInfo = null,
			foundryIdToItemInfo = null,
			foundryIdToEmbedEntries = null,
		},
	) {
		if (!Object.keys(json.system?.activities || {}).length) {
			if (json.effects?.some(effect => effect.system?.rider?.activities?.length)) throw new Error(`Item "${json.name}" has rider activity references but no activities!`);
			delete json.system?.activities;
			return {};
		}

		const name = json.name;
		if (!name) throw new Error(`Item "${json._id}" did not have a name!`);

		const cvState = new this._ActivityConverterState({nameIdGeneratorEffects});
		const effectIdLookup = {};

		const activitiesPreProcessedIds = _ActivitiesPreProcessor.getActivities(json);

		const activities = activitiesPreProcessedIds
			.map(activity => this._getActivity({
				logger,
				json,
				getHtmlEntries,
				foundryIdToConsumptionTarget,
				foundryIdToSpellInfo,
				foundryIdToMonsterInfo,
				foundryIdToItemInfo,
				foundryIdToEmbedEntries,
				cvState,
				activity,
				effectIdLookup,
			}))
			.filter(Boolean);

		if (activities.length === 1) {
			delete activities[0].img;
		}

		delete json.system.activities;

		if (!activities.some(activity => !this._isOnlyNamedConsumption({activity}))) {
			return {};
		}

		return {
			activities,
			effectIdLookup,
		};
	}

	static _getActivity (
		{
			logger,
			json,
			getHtmlEntries,
			foundryIdToConsumptionTarget,
			foundryIdToSpellInfo,
			foundryIdToMonsterInfo,
			foundryIdToItemInfo,
			foundryIdToEmbedEntries,
			cvState,
			activity,
			effectIdLookup,
		},
	) {
		activity = this._getPreClean({logger, json, activity});
		if (!activity) return null;

		this._mutEffects({json, cvState, activity, effectIdLookup, foundryIdToItemInfo});

		this._mutBehaviors({json, cvState, activity, effectIdLookup});

		this._mutConsumption({activity, foundryIdToConsumptionTarget});

		this._mutSpell({activity, foundryIdToSpellInfo});

		this._mutSummonProfiles({activity, foundryIdToMonsterInfo});

		this._mutDescription({json, activity, getHtmlEntries, foundryIdToSpellInfo, foundryIdToMonsterInfo, foundryIdToItemInfo, foundryIdToEmbedEntries});

		this._mutPostClean(activity);

		return activity;
	}

	static _getPreClean ({logger, json, activity}) {
		this._getPreClean_mutNonSpell({json, activity});
		this._getPreClean_mutSpell({json, activity});
		this._getPreClean_mutSummon({json, activity});
		this._getPreClean_mutTransform({json, activity});
		this._getPreClean_mutForward({activity});

		if (activity.duration?.units === "inst") delete activity.duration.units;
		if (activity.range?.units === "self") delete activity.range.units;

		if (!activity.target?.template?.type) delete activity.target?.template;
		delete activity.target?.prompt;

		Object.entries(activity)
			.forEach(([k, v]) => {
				if (v == null || typeof v !== "object") return;
				if (!v.override) return;
				logger.warn(
					`"override" found in "${k}" for activity "${json.name}" -> "${activity.name || activity.type}" ("${json._id}" -> "${activity._id}"):\n${JSON.stringify(v, null, "\t")}`,
					"activity.override",
				);
				delete v.override;
			});

		const out = ConverterUtil.getWithoutFalsy(
			activity,
			{
				pathsRetain: [
					"activation.type", // the default is "action"; 'empty string' is a specific "None"
				],
			},
		);
		if (!out) return null;

		["sort"].forEach(prop => delete out[prop]);

		return out;
	}

	/**
	 * Remove spell-specific data from non-spell activities
	 */
	static _getPreClean_mutNonSpell ({json, activity}) {
		if (json.type === "spell") return;

		delete activity?.consumption?.spellSlot;

		if (activity.damage?.parts?.length) {
			activity.damage.parts.forEach(dmgPart => delete dmgPart?.scaling?.number);
		}
	}

	static _getPreClean_mutSpell ({json, activity}) {
		if (json.type !== "spell") return;

		// Delete implicit "consumes spell slot" for spells
		if (activity?.consumption?.spellSlot !== false) delete activity.consumption.spellSlot;

		// Remove default Plutonium-generated name
		if (activity.name === "Cast" && Object.keys(json.system.activities).length === 1) delete activity.name;
	}

	static _getPreClean_mutSummon ({json, activity}) {
		if (activity.type !== "summon") return;

		delete activity?.summon?.prompt;

		activity.profiles
			?.forEach(profile => {
				delete profile._id;
			});
	}

	static _getPreClean_mutTransform ({json, activity}) {
		if (activity.type !== "transform") return;

		activity.profiles
			?.forEach(profile => {
				delete profile._id;
			});
	}

	static _getPreClean_mutForward ({activity}) {
		if (activity.type !== "forward") return;
		if (!activity.activity?.id) return;

		activity.activity.foundryId = activity.activity.id;
		delete activity.activity.id;
	}

	static _mutPostClean (act) {
		["_id"].forEach(prop => delete act[prop]);

		if (act.img?.startsWith("systems/dnd5e/icons/svg/")) delete act.img;

		// Strip behavior IDs, as seem to be (as of dnd5e 6.0.x) array item identifier only
		// TODO(Future) may need to re-appraise if more complex behaviors are added
		act.behaviors
			?.forEach(behavior => delete behavior._id);
	}

	/* -------------------------------------------- */

	static _mutEffects ({json, cvState, activity, effectIdLookup, foundryIdToItemInfo}) {
		delete activity.appliedEffects; // Derived duplicate of `effects.[]._id`

		if (!activity.effects?.length) return;

		activity.effects = activity.effects.map(effRef => this._getMutEffect({json, cvState, effRef, effectIdLookup, foundryIdToItemInfo}));

		return effectIdLookup;
	}

	static _ALLOWED_EFF_REF_KEYS = new Set([
		"level",
		"onSave",
	]);

	static _getMutEffect ({json, cvState, effRef, effectIdLookup, foundryIdToItemInfo}) {
		const effRefOut = {};

		this._getMutEffect_id({json, cvState, effRef, effRefOut, effectIdLookup});
		this._getMutEffect_riders({cvState, effRef, effRefOut, effectIdLookup, foundryIdToItemInfo});
		this._getMutEffect_details({effRef, effRefOut});

		const keysUnknown = Object.keys(effRef)
			.filter(k => !this._ALLOWED_EFF_REF_KEYS.has(k));

		if (keysUnknown.length) throw new Error(`Unexpected keys in activity effect "${JSON.stringify(effRef)}" for document "${json.name}"!`);

		return effRefOut;
	}

	static _getMutEffect_id ({json, cvState, effRef, effRefOut, effectIdLookup}) {
		if (!effRef._id) throw new Error(`Missing "_id" key in effect reference "${JSON.stringify(effRef)}" for document "${json.name}"!`);
		if (effectIdLookup[effRef._id]) {
			effRefOut.foundryId = effectIdLookup[effRef._id];
		} else {
			effectIdLookup[effRef._id] = effRefOut.foundryId = cvState.getNextEffectId();
		}
		delete effRef._id;
	}

	static _getMutEffect_riders ({cvState, effRef, effRefOut, effectIdLookup, foundryIdToItemInfo}) {
		if (effRef.riders?.activity?.length) {
			// Activity IDs are pre-mapped, therefore just copy
			foundry.utils.setProperty(effRefOut, "riders.activity", effRef.riders.activity);
			delete effRef.riders.activity;
		}

		if (effRef.riders?.effect?.length) {
			const effectIdsMapped = effRef.riders.effect
				.map(id => {
					return {foundryId: effectIdLookup[id] ||= cvState.getNextEffectId()};
				});
			foundry.utils.setProperty(effRefOut, "riders.effect", effectIdsMapped);
			delete effRef.riders.effect;
		}

		if (effRef.riders?.item?.length) {
			const itemIdsMapped = effRef.riders.item
				.map(uuid => foundryIdToItemInfo?.[uuid] ? `@item[${foundryIdToItemInfo[uuid].uid}]` : uuid);
			foundry.utils.setProperty(effRefOut, "riders.item", itemIdsMapped);
			delete effRef.riders.item;
		}

		delete effRef.riders;
	}

	static _getMutEffect_details ({effRef, effRefOut}) {
		this._ALLOWED_EFF_REF_KEYS
			.forEach(prop => {
				if (effRef[prop] == null) return;
				effRefOut[prop] = effRef[prop];
				delete effRef[prop];
			});
	}

	/* -------------------------------------------- */

	static _mutBehaviors ({json, cvState, activity, effectIdLookup}) {
		(activity.behaviors || [])
			.filter(behavior => behavior.type === "applyActiveEffect" && behavior.config?.effects?.length)
			.forEach(behavior => {
				behavior.config.effects = behavior.config.effects
					.map(uuid => {
						const mActiveEffect = /^\.ActiveEffect\.(?<id>[^.]+)$/.exec(uuid);
						if (!mActiveEffect) throw new Error(`Unhandled region effect UUID "${uuid}" in document "${json.name}"!`);

						const {id} = mActiveEffect.groups;

						if (!json.effects?.some(effect => effect._id === id)) throw new Error(`Could not find region effect "${id}" in document "${json.name}"!`);
						return {foundryId: effectIdLookup[id] ||= cvState.getNextEffectId()};
					});
			});
	}

	/* -------------------------------------------- */

	static _CONSUMPTION_RESOURCE_MAPPINGS = {
		// -- Class
		"bardic-inspiration": "Bardic Inspiration",

		// Cleric
		"phbclcChannelDiv": "Channel Divinity",
		"channel-divinity": "Channel Divinity",

		// Monk
		"phbmnkMonksFocus": "Focus Point",
		"monks-focus": "Focus Point",

		// Paladin
		"phbpdnChannelDiv": "Channel Divinity",

		// Sorcerer
		"phbscrFontOfMagi": "Sorcery Point",
		"font-of-magic": "Sorcery Point",
		"innate-sorcery": "Innate Sorcery",

		// Ranger
		"favored-enemy": "Favored Enemy",

		// -- Subclass
		// Fighter
		"phbftrCombatSupe": "Superiority Die",

		// Rogue
		"soul-trinkets": "Soul Trinket",
	};

	static _mutConsumption ({activity, foundryIdToConsumptionTarget}) {
		if (!activity.consumption?.targets?.length) return;

		activity.consumption.targets
			.forEach(consTarget => {
				if (consTarget.type !== "itemUses") return;
				if (!consTarget.target) return;

				// Compendium.dnd-players-handbook.classes.Item.phbbrbRage000000
				const foundryUuidParts = consTarget.target.split(".").map(it => it.trim()).filter(Boolean);

				const consumesName = this._CONSUMPTION_RESOURCE_MAPPINGS[foundryUuidParts.at(-1)];
				if (consumesName) {
					consTarget.target = {
						consumes: {
							name: consumesName,
						},
					};
					return;
				}

				const fromLookup = foundryUuidParts.at(-1)
					? foundryIdToConsumptionTarget?.[foundryUuidParts.at(-1)]
					: null;
				if (fromLookup) {
					consTarget.target = fromLookup;
					return;
				}

				// Migrate manually; placeholder values to trigger schema error
				consTarget.target = {
					prop: true,
					uid: true,
				};
			});
	}

	/* -------------------------------------------- */

	static _mutSpell ({activity, foundryIdToSpellInfo}) {
		if (!activity.spell?.uuid) return;

		if (!foundryIdToSpellInfo?.[activity.spell.uuid]) {
			// Migrate manually; placeholder value to trigger schema error
			activity.spell.uuid = true;
			return;
		}

		activity.spell.uuid = `@spell[${foundryIdToSpellInfo[activity.spell.uuid].uid}]`;
	}

	/* -------------------------------------------- */

	static _mutSummonProfiles ({activity, foundryIdToMonsterInfo}) {
		if (!activity.profiles?.length) return;

		activity.profiles
			.forEach(profile => {
				if (profile.count && typeof profile.count === "string" && !isNaN(profile.count)) profile.count = Number(profile.count);
				if (profile.count === 1) delete profile.count;
			});

		activity.profiles = activity.profiles
			.filter(profile => {
				if (!profile.uuid) return true;
				if (foundryIdToMonsterInfo?.[profile.uuid] == null) return true;
				return !foundryIdToMonsterInfo[profile.uuid].isIgnored;
			});

		if (!activity.profiles.length) return delete activity.profiles;

		activity.profiles
			.forEach(profile => {
				if (!profile.uuid) return;

				if (!foundryIdToMonsterInfo?.[profile.uuid]) {
					// Migrate manually; placeholder value to trigger schema error
					profile.uuid = true;
					return;
				}

				profile.uuid = `@creature[${foundryIdToMonsterInfo[profile.uuid].uid}]`;
			});
	}

	/* -------------------------------------------- */

	/**
	 * If every activity is exactly of the form:
	 * ```
	 * {
	 * 	"type": "...",
	 * 	"consumption": {
	 * 		"targets": [
	 * 			{
	 * 				"type": "itemUses",
	 * 				"value": "1",
	 * 				"target": {
	 * 					"consumes": {
	 * 						"name": "..."
	 * 					}
	 * 				}
	 * 			}
	 * 		]
	 * 	}
	 * }
	 * ```
	 * then they can be ignored, as we expect to set the "consumes" info on the matching
	 *   5etools entity.
	 */
	static _isOnlyNamedConsumption ({activity}) {
		const cpy = foundry.utils.duplicate(activity);
		["name", "type"].forEach(prop => delete cpy[prop]);
		if (Object.keys(cpy).some(k => k !== "consumption")) return false;
		if (Object.keys(cpy.consumption).some(k => k !== "targets")) return false;
		if (cpy.consumption.targets.length !== 1) return false;
		const [consumption] = cpy.consumption.targets;
		if (consumption.type !== "itemUses") return false;
		if (isNaN(consumption.value)) return false;
		if (Object.keys(consumption.target).some(k => k !== "consumes")) return false;
		if (!consumption.target?.consumes?.name) return false;
		if (Object.keys(consumption.target.consumes).some(k => k !== "name")) return false;
		return true;
	}

	/* -------------------------------------------- */

	static _getDescriptionEntries ({json, html, getHtmlEntries, foundryIdToSpellInfo, foundryIdToMonsterInfo, foundryIdToItemInfo, foundryIdToEmbedEntries}) {
		if (!html) return null;

		const descriptionEntriesRaw = ConverterUtil.getRawDescriptionEntries({json, html, getHtmlEntries});
		if (!descriptionEntriesRaw) return null;

		const out = HtmlConverterPostProcessor.getPostProcessed(
			descriptionEntriesRaw,
			{
				name: json.name,
				uuid: json._uuid,
				foundryIdToSpellInfo,
				foundryIdToMonsterInfo,
				foundryIdToItemInfo,
				foundryIdToEmbedEntries,
			},
		);
		if (!out?.length) return null;

		return typeof out === "string" ? [out] : out;
	}

	static _mutDescription ({json, activity, getHtmlEntries, foundryIdToSpellInfo, foundryIdToMonsterInfo, foundryIdToItemInfo, foundryIdToEmbedEntries}) {
		const htmlValue = activity?.description?.value;
		const htmlChatFlavor = activity?.description?.chatFlavor;
		if (!htmlValue && !htmlChatFlavor) return;

		if (getHtmlEntries == null) throw new Error(`"getHtmlEntries" must be provided for activity description conversion!`);

		const descriptionEntries = this._getDescriptionEntries({json, html: htmlValue, getHtmlEntries, foundryIdToSpellInfo, foundryIdToMonsterInfo, foundryIdToItemInfo, foundryIdToEmbedEntries});
		const descriptionEntriesChat = this._getDescriptionEntries({json, html: htmlChatFlavor, getHtmlEntries, foundryIdToSpellInfo, foundryIdToMonsterInfo, foundryIdToItemInfo, foundryIdToEmbedEntries});

		delete activity.description.value;
		delete activity.description.chatFlavor;

		if (!Object.keys(activity.description).length) delete activity.description;

		if (descriptionEntries?.length === 1 && typeof descriptionEntries[0] === "string") activity.description = descriptionEntries[0];
		else if (descriptionEntries) activity.descriptionEntries = descriptionEntries;

		if (descriptionEntriesChat?.length === 1 && typeof descriptionEntriesChat[0] === "string") activity.descriptionChat = descriptionEntriesChat[0];
		else if (descriptionEntriesChat) activity.descriptionEntriesChat = descriptionEntriesChat;
	}
}
