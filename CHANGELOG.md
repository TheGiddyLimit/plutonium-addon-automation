# Changelog

## 0.9.2

> 2026-11-30

- Updated "Cauldron of Plentiful Resources" integration for compatibility with current prerelease

## 0.9.1

> 2026-10-26

- Removed references to, and recommended install ref of, ActiveAuras (no longer available in v14)

## 0.9.0

> 2026-10-24

- Added support for v14 and dnd5e 6.x.y (and dropped support for previous versions)
- Updated "Cauldron of Plentiful Resources" integration for compatibility with current prerelease
- Fixed integrations failing to override SRD values in some cases
- Fixed styling of "Configure Dependencies" menu

## 0.8.4

> 2026-05-11

- Fixed styling of settings modals
- Fixed "fix setting" buttons failing to have any effect


## 0.8.3

> 2026-05-05

- Fixed "Cauldron of Plentiful Resources" integration failing to link Zealot Barbarian "Warrior of the Gods" uses

## 0.8.2

> 2026-04-29

- Added workaround for "Cauldron of Plentiful Resources" integration failing to link Bardic Inspiration die

## 0.8.1

> 2025-09-17

- Fixed possible crash when importing items with "Cauldron of Plentiful Resources" integration active

## 0.8.0

> 2025-09-07

- Added support for dnd5e 5.1.x (and dropped support for older versions)

## 0.7.12

> 2024-12-31

- (Version lock to dnd5e 3.x)

## 0.7.11

> 2024-08-18

- (Compatibility update for Plutonium 1.84.x+)

## 0.7.10

> 2024-08-16

- Fix crash when building Convenient Effects data with DFreds Convenient Effects v7.y.z

## 0.7.9

> 2024-07-19

- Switched various spells (5 total) to prefer data provided by "Chris's Premades"
- Updated spells ported from D&D Beyond Importer (<https://github.com/MrPrimate/ddb-importer>)
- Switched to DAE's "DIME" for item macros, and removed "Item Macro" dependency

## 0.7.8

> 2024-04-03

- Updated effects to match latest Plutonium version
- Fixed rare load-order startup crash

## 0.7.7

> 2024-01-06

- Improved "Chris's Premades" integration:
  - Improved Battle Master Fighter support
  - Fixed Shield item/spell confusion
  - Fixed crash on missing flags

## 0.7.6

> 2024-01-06

- Improved "Chris's Premades" integration support for
  - Bardic Inspiration
  - Druid "Circle of Stars" subclass
  - Metamagic options 

## 0.7.5

> 2024-01-03

- Fixed "Chris's Premades" integration failing to apply for players
- Fixed "Chris's Premades" failing to locate "Ki Points" automation

## 0.7.4

> 2023-12-30

- Switched various spells (~20 total) to prefer data provided by "Chris's Premades," as these automations are of higher quality _[or in some cases, actually work!]_
- Updated "Chris's Premades" integration to better handle latest module version

## 0.7.3

> 2023-11-26

- Added "actor type" pass-through, enabling future Plutonium fixes around "Chris's Premades" integration

## 0.7.2

> 2023-11-23

- Fixed "ADD" active effects missing leading operator
- Fixed rare missing-flag crash when using the "Chris's Premades" integration

## 0.7.1

> 2023-11-21

- Added compatibility with dnd5e 2.4.x

## 0.7.0

> 2023-09-19

- Ported and integrated various spell macros from D&D Beyond Importer (<https://github.com/MrPrimate/ddb-importer>), increasing spell automation to approximate parity (assuming the use of "Chris's Premades" and "Midi SRD" modules)
- Fixed Rage automation failing to exclude SRD effect

## 0.6.3

> 2023-08-04

- Improved source accuracy of data returned by the "Chris's Premades" integration

## 0.6.2

> 2023-08-02

- Fixed module integrations attempting to run when the associated module is inactive

## 0.6.1

> 2023-08-02

- Fixed Midi SRD integration failing to find SRD-renamed documents
 - Fixed crash when processing integration data which does not include active effects

## 0.6.0

> 2023-08-01

- Added optional integration with the "Midi SRD" module

## 0.5.1

> 2023-06-14

- Bumped compatible version
- Added dependency disclaimer

## 0.5.0

> 2023-04-17

- Added optional integration with the "Chris's Premades" module, allowing Plutonium to use CPR's data to enhance imported content

## 0.4.1

> 2023-02-25

- Fix crash when building Convenient Effects data with DFreds Convenient Effects v4.y.z

## 0.4.0

> 2023-02-25

- Added notifications for missing optional modules during import
- Item macros may now declare required modules
- Switched to `@attributes.prof` over `@prof`, as the former is always available and the latter is derived
- Fixed level scaling for XGE's Toll the Dead
- Fixed crash when creating temporary documents containing Convenient Effects (e.g. via Quick Insert-ing an actor)
- Improved documentation
- (Switched to JSON source for changelog; Markdown changelog now generated from JSON)

## 0.3.7

> 2023-02-05

- Fixed download URL

## 0.3.6

> 2023-02-05

- Updated module dependency URLs
- Fixed Midi QOL "Apply Convenient Effects" auto-config value

## 0.3.5

> 2023-02-04

- Fixed Midi QOL dependency auto-configuration clobbering other Midi QOL settings
- Fixed Aura of Vitality cast level (thanks @ Szefo09 and @ nickelpro)
- Fixed Convenient Effects failing to include their Active Token Effects/Token Magic FX effects
- Added support for "Torch" and "Dimension Door"
