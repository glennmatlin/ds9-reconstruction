# Public sources and reuse

I keep the project build self-contained. A link below is a place to study a feature. The viewers, builders and tests work without fetching these files.

## Museum views

I checked the five linked file pages on 24 December 2026. Each lists [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/) for the photograph. The linked pages give the original upload, photographer, license and history. I linked the images because I haven't established separate redistribution rights for the miniature designs depicted in them. See [Wikimedia's guide to models and props](https://commons.wikimedia.org/wiki/Commons:Copyright_rules_by_subject_matter#Models) and [derivative works](https://commons.wikimedia.org/wiki/Commons:Derivative_works).

| Subject | Source pages | How I use the view |
| --- | --- | --- |
| DS9 upper core | [Close view](https://commons.wikimedia.org/wiki/File:Deep_Space_Nine_filming_model_-_Star_Trek_-_Exploring_New_Worlds_Exhibit_at_the_Henry_Ford_Museum,_Dearborn,_Michigan_-_49785774476.jpg) and [whole model](https://commons.wikimedia.org/wiki/File:Deep_Space_Nine_filming_model_-_Star_Trek_-_Exploring_New_Worlds_Exhibit_at_the_Henry_Ford_Museum,_Dearborn,_Michigan_-_49785772831.jpg) | I fitted the skirt and drum in the [core study](Station-core-study.md). |
| DS9 upper core | [Oblique view](https://commons.wikimedia.org/wiki/File:Deep_Space_Nine_filming_model_-_Star_Trek_-_Exploring_New_Worlds_Exhibit_at_the_Henry_Ford_Museum,_Dearborn,_Michigan_-_49785246638.jpg) | I kept this angle separate to check the fit. |
| DS9 lower core | Four copyrighted studio photographs from an auction listing and one production photograph, not linked or included | I took measurements only for the [core study](Station-core-study.md#lower-core). |
| DS9 habitat ring | Seven copyrighted studio photographs from the same auction, not linked or included, and the museum close view above | I took measurements only for the [core study](Station-core-study.md#habitat-ring). |
| Enterprise exhibit | [Museum view one](https://commons.wikimedia.org/wiki/File:USS_Enterprise_star_ship_filming_model_-Star_Trek_-_The_Next_Generation_-_Star_Trek-_Exploring_New_Worlds_Exhibit_at_the_Henry_Ford_Museum,_Dearborn,_Michigan_-_49785050153.jpg) and [museum view two](https://commons.wikimedia.org/wiki/File:USS_Enterprise_star_ship_filming_model_-Star_Trek_-_The_Next_Generation_-_Star_Trek-_Exploring_New_Worlds_Exhibit_at_the_Henry_Ford_Museum,_Dearborn,_Michigan_-_49785945062.jpg) | These are candidates for examining model variants. Verify the version and restoration history before using them to settle a dimension. |

The [Enterprise study](enterprise/README.md) records competing scales and the basis of each set of points, including [design patent D307923](https://patents.google.com/patent/USD307923S/en). The guide geometry contains measured landmarks. The printed artwork and scans remain outside the project.

## What travels with the source

| Material | Permission and location |
| --- | --- |
| Original program code, tests and builders | The [noncommercial software grant](LICENSE.md#original-software) covers the contributions I can license. |
| Original meshes, procedural fields, diagrams, previews and documentation | The [creative work terms](LICENSE.md#original-creative-work) apply to the contributions I can license. Underlying designs and trademarks remain separate. |
| Bundled browser libraries and fonts | I keep [Three.js](explorer/licenses/three.txt), [its fonts](explorer/licenses/three-fonts.txt), [fflate](explorer/licenses/fflate.txt) and [Barlow Condensed](explorer/licenses/barlow-condensed.txt) under their own terms. The builders embed the applicable notices. |
| Optional specialist tools | The [installer](.claude/skills/blender-production/references/specialists.md) verifies separately installed upstream sources and retains their licenses. |

## Adding an outside file

I can include a public-domain or openly licensed work once I've checked its provenance, what it depicts and the exact intended use. A public webpage alone doesn't establish permission. I check the original file page and any underlying works before copying a photograph, baking a texture, embedding a font or adapting a diagram.

1. Record the file path, title, creator or required credit, permanent source URL, date, checksum, governing license and version or public-domain basis, and any modifications.
2. Identify where it will travel, including packed Blender data, previews, embedded browser assets and exports. Retain the original license, notices and credit in every distributed form that requires them. Keep any share-alike adaptation under the applicable terms. The project's noncommercial conditions apply only to the project's own contributions.
3. If redistribution or adaptation remains unclear, cite a public source page where appropriate and keep the bytes out of Git. Use an original synthetic fixture for tests. Keep private archives, book scans, restricted model packages, recordings and internal review material outside this checkout.
