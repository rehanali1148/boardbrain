# BoardBrain Reference Lab: credits and licences

## Our own work

The Reference Lab home page, chapter finder, link list, embed script, offline cache and build script (everything in `shell/` and `tools/`) were written for BoardBrain and belong to BoardBrain / MindMergeAI. The five tools inside it are BoardBrain's own work too; their credits follow below, copied from each tool's own ATTRIBUTION.md.

## 3D anatomy models (must stay credited)

The 3D Body uses models adapted from **BodyParts3D, © The Database Center for Life Science, licensed under CC Attribution 4.0 International**, and from the **HuBMAP Human Reference Atlas** (heart, kidney and eye by Kristen Browne and Heidi Schlehlein), also **CC BY 4.0**. The 3D Body prints each organ's credit line under its 3D stage, the lab page footer repeats a short credit, and this page lists the full credits. Keep all three in place on any copy of the Reference Lab.

## Libraries shipped

| Library | Licence | Used by |
|---------|---------|---------|
| React, React DOM 18.3 | MIT | all five tools |
| three.js 0.170 | MIT | 3D Body, Molecule Lab |

Their licence texts are in `THIRD_PARTY_LICENSES.txt`, which ships with the site.

## Fonts

Red Hat Display and Red Hat Text, SIL Open Font License 1.1, copied from the @fontsource packages and served from the Reference Lab's own `fonts/` folder. No call goes to Google Fonts or any other outside server. Licence text: `fonts/OFL-LICENSE.txt`.

## Build-only tools (not shipped)

esbuild (MIT) runs the build script. Node.js (MIT) runs it. Neither is sent to students.


---

# From 3D Body (3d-viewer/ATTRIBUTION.md)

## Attribution for the 3D heart model

BoardBrain's heart viewer code (everything in `src/`, `demo/` and `pipeline/`) was written for BoardBrain and belongs to BoardBrain / MindMergeAI.

The 3D shapes in `public/models/heart.glb` are adapted from two open sources. Both allow free use, including in a paid product, as long as the credit below is shown. Keep this credit visible on any page that shows the model (the viewer already prints a short version under the 3D stage).

## 1. Heart chambers, septum, valves and papillary muscles

Kristen Browne; Heidi Schlehlein. 2022. *3D Reference Organ for Heart, Male v1.2.* HuBMAP Human Reference Atlas. https://doi.org/10.48539/HBM373.VSTV.568

- Licence: Creative Commons Attribution 4.0 International (CC BY 4.0), https://creativecommons.org/licenses/by/4.0/
- Source file: https://github.com/hubmapconsortium/ccf-releases/blob/main/v1.2/models/VH_M_Heart.glb
- Built from Visible Human Male data provided by the U.S. National Library of Medicine.

## 2. Aorta and its arch branches, pulmonary artery, pulmonary veins, superior and inferior vena cava, coronary arteries

BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International.

- Licence page (checked 18 Dec 2026; page dated 27 Feb 2025): https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html
- Data used: BodyParts3D release 3.0 (2011-09-15), via the STL mirror at https://github.com/Kevin-Mattheus-Moerman/BodyParts3D
- Paper: Mitsuhashi N, et al. BodyParts3D: 3D structure database for anatomical concepts. Nucleic Acids Res. 2009;37:D782-5. https://doi.org/10.1093/nar/gkn613

## What BoardBrain changed

Vessel shapes from BodyParts3D were scaled, rotated and moved to fit the HuBMAP heart; lung branches were cut away near the heart; the four papillary muscles were joined into one part; all parts were renamed, simplified to about a quarter of their triangles, and compressed with meshopt. Colours are BoardBrain's own.

## Note on older licence text

Files from BodyParts3D release 3.0 carry an older licence line, "CC Attribution-Share Alike 2.1 Japan". The licensor's current licence page says CC BY 4.0, and we follow that. If BoardBrain ever had to follow the older text, share-alike would apply only to the vessel shapes: we would keep `heart.glb` open under the same licence with this credit. BoardBrain's own code, design and notes would still be BoardBrain's.

## Not used

Z-Anatomy (CC BY-SA 4.0) was not used, to keep the model free of share-alike terms. No shapes, textures or designs from Zygote Body, BioDigital, Complete Anatomy, Visible Body or any other paid app were used or copied.

---

## Attribution for the 3D Body organs (added Dec 2026)

The 3D Body page adds lungs, digestive system, kidneys and urinary system, brain, eye, ear and skeleton. BoardBrain's code for all of these (everything in `src/body/`, `demo/`, `test/` and `pipeline/`) was written for BoardBrain and belongs to BoardBrain / MindMergeAI. Each organ's credit line is printed under its 3D stage.

## BodyParts3D (CC BY 4.0)

Used for: `lungs.glb` (larynx, trachea, bronchi, lung lobes, diaphragm, ribs and costal cartilages, sternum), `gut.glb` (oesophagus to rectum, appendix, liver, gallbladder, pancreas), `urinary.glb` (kidneys, ureters, bladder, urethra, renal arteries and veins, adrenal glands, aorta and vena cava cropped to the abdomen), `brain.glb` (cerebral gyri grouped into lobes, cerebellum, brainstem, thalamus, hypothalamus, pituitary, corpus callosum, ventricles, optic nerves) and `skeleton.glb` (219 bones grouped into named bones, plus the right biceps and triceps).

Credit: BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International. Licence page read 18 Dec 2026: https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html . Same release, mirror and paper as above.

## HuBMAP Human Reference Atlas (CC BY 4.0)

- `kidney.glb` (Inside the kidney): Kristen Browne; Heidi Schlehlein. *3D Reference Organ for Kidney, Male, Left v1.2.* HuBMAP. https://doi.org/10.48539/HBM562.JGPS.244
- `eye.glb`: Kristen Browne; Heidi Schlehlein. *3D Reference Organ for Eye, Male, Left v1.2.* HuBMAP. https://doi.org/10.48539/HBM858.KCTG.666
- Licence for both (read in each organ's own record in github.com/hubmapconsortium/ccf-releases, v1.4/markdown/ref-organs): CC BY 4.0.

## Drawn in code by BoardBrain (no outside source)

The alveolus close-up, the nephron, the neuron, the optic nerve, the whole ear (outer, middle and inner ear), light rays, sound waves and every moving dot are built from simple shapes in BoardBrain's own code. They are drawn larger than life and the page says so.

## What BoardBrain changed

Parts were chosen and grouped (for example gyri into lobes), renamed, centred, scaled, simplified to a fraction of their triangles and compressed with meshopt. Colours, notes, exam tips, animations and quizzes are BoardBrain's own.

## Checked and not used

- The HuBMAP Allen Brain model is **not** CC BY. It is under the Allen Institute's terms of use, so the brain comes from BodyParts3D instead.
- Z-Anatomy (CC BY-SA) is still not used.
- Nothing from Zygote Body, BioDigital, Complete Anatomy, Visible Body or any other paid app was used or copied.


---

# From Molecule Lab (molecule-lab/ATTRIBUTION.md)

## Attribution and licences

## Our own work

All code in `src/`, `demo/`, `test/` and `pipeline/` was written for BoardBrain: the 3D engine, the 2D formula drawings, the VSEPR and bonding logic, the functional group list, the exam notes, the questions, answers and worked solutions. The molecule files in `public/molecules/` were made by our own pipeline from SMILES strings (plain-text chemical formulas, which are facts, not anyone's work) and from crystal and VSEPR shapes we built by hand. No code, models, drawings or questions were copied from another molecule viewer, website, textbook or past paper. BoardBrain owns it and may change, sell or self-host it freely.

## Libraries shipped with the tool

| Library | Licence | Use |
|---------|---------|-----|
| React, React DOM 18.3 | MIT | the user interface |
| three.js 0.170 | MIT | drawing the 3D scene (WebGL), OrbitControls for turning and zooming |

All are free for commercial use. Keep their MIT licence notices (in `node_modules/react/LICENSE` and `node_modules/three/LICENSE`) with any copy you distribute.

## Build-only tools (not shipped)

| Tool | Licence | Use |
|------|---------|-----|
| RDKit 2026.09 | BSD 3-Clause | run once on our build machine to make 3D positions, 2D layouts, wedges, ring flags and chiral centres for the JSON files |
| TypeScript, esbuild, @types/* | Apache-2.0 / MIT | type checking and building |

RDKit is not shipped to students. Its output (atom positions and layouts) is generated data, and the BSD licence allows commercial use either way.

## Not used, on purpose

- **MolView**: AGPL licence, so none of its code is used. A plain link to molview.org would be fine, but the lab does not need one.
- **PubChem** and other online databases: not called at run time, and no files were downloaded from them; every model is made by our own pipeline.
- **Jmol / JSmol**: LGPL, so not used.
- **3Dmol.js**: BSD, allowed, but not needed; our own three.js engine is lighter for phones.
- Paid apps and commercial 3D molecule products: none of their models, designs or text were used.

## Fonts

The demo page loads Red Hat Display and Red Hat Text from Google Fonts (SIL Open Font License, free). To be fully self-hosted, remove the two `fonts.googleapis.com` lines in `demo/index.html`, or download the fonts to the server. The component itself uses whatever font the page uses.

## Syllabus

Topic lists were read from the AKU-EB SSC and HSSC Chemistry syllabus documents. Only the topic names guided which models and questions to build; no text was copied.


---

# From Circuit Lab (circuit-sim/ATTRIBUTION.md)

## Attribution and licences

## Our own work

All code in `src/`, `demo/` and `test/` was written for BoardBrain: the circuit solver, the board and part drawings, the questions, answers and worked solutions. No code, drawings or questions were copied from another simulator, website, textbook or past paper. BoardBrain owns it and may change, sell or self-host it freely.

## Libraries shipped with the tool

| Library | Licence | Use |
|---------|---------|-----|
| React, React DOM 18.3 | MIT | the user interface |

Both are free for commercial use. Keep their MIT licence notice (it is in `node_modules/react/LICENSE`) with any copy you distribute.

Build-only tools (not shipped): TypeScript (Apache-2.0), esbuild (MIT), @types/react (MIT).

## Not used, on purpose

- **Falstad CircuitJS** is GPL-licensed. Using its code would force BoardBrain to publish its own code under the GPL, so none of it is used.
- **PhET** circuit simulations: the newer ones are for non-commercial use only, so they are not used.

## Fonts

The demo page loads Red Hat Display and Red Hat Text from Google Fonts (SIL Open Font License, free). To be fully self-hosted, remove the two `fonts.googleapis.com` lines in `demo/index.html`, or download the fonts to the server. The component itself uses whatever font the page uses.

## Syllabus

Topic lists were read from the AKU-EB SSC and HSSC Physics syllabus documents. Only the topic names guided which questions to write; no text was copied.


---

# From Graph Lab (graph-lab/ATTRIBUTION.md)

## Attribution and licences

## Our own work

All code in `src/`, `demo/` and `test/` was written for BoardBrain: the plotter, the maths and motion models, the scene drawings, the questions, answers and worked solutions. No code, drawings or questions were copied from another graphing tool, simulation, website, textbook or past paper. BoardBrain owns it and may change, sell or self-host it freely.

## Libraries shipped with the tool

| Library | Licence | Use |
|---------|---------|-----|
| React, React DOM 18.3 | MIT | the user interface |

Both are free for commercial use. Keep their MIT licence notice (it is in `node_modules/react/LICENSE`) with any copy you distribute.

Build-only tools (not shipped): TypeScript (Apache-2.0), esbuild (MIT), @types/react (MIT).

## Not used, on purpose

- **GeoGebra**: its apps and embeds need a paid licence for commercial use, so none of it is used.
- **Desmos**: its graphing API needs an API key under Desmos's terms, so it is not used.
- **PhET** simulations: the newer ones are for non-commercial use only, so they are not used.
- No chart or plotting library is used; the SVG plotter is our own.

## Fonts

The demo page loads Red Hat Display and Red Hat Text from Google Fonts (SIL Open Font License, free). To be fully self-hosted, remove the two `fonts.googleapis.com` lines in `demo/index.html`, or download the fonts to the server. The component itself uses whatever font the page uses.

## Syllabus

Topic lists were read from the AKU-EB SSC and HSSC Maths and Physics syllabus documents. Only the topic names guided which tools and questions to build; no text was copied.


---

# From Code Visualiser (code-visualiser/ATTRIBUTION.md)

## Attribution and licences

## Our own work

All code in `src/`, `demo/` and `test/` was written for BoardBrain: the lexer, both parsers, the interpreter for C, C++, JavaScript and Python, the step explanations, the memory and trace-table drawings, the 56 example programs, and the 12 questions with their answers, hints and worked solutions. No code, examples or questions were copied from another visualiser, website, textbook or past paper. BoardBrain owns it and may change, sell or self-host it freely.

## Libraries shipped with the tool

| Library | Licence | Use |
|---------|---------|-----|
| React, React DOM 18.3 | MIT | the user interface |

Both are free for commercial use. Keep their MIT licence notice (it is in `node_modules/react/LICENSE`) with any copy you distribute.

Build and test tools (not shipped): TypeScript (Apache-2.0), esbuild (MIT), @types/react (MIT), jsdom (MIT, only for the optional click-through test).

## Not used, on purpose

- **Python Tutor** (pythontutor.com): it runs students' code on its own outside server, and BoardBrain would depend on someone else's terms and uptime, so none of it is used.
- **Skulpt, Brython, Pyodide**: free, but large downloads (Pyodide is several MB) and they do not give the step-by-step memory pictures, so our own small Python interpreter is used instead.
- **JSCPP** and other in-browser C/C++ interpreters: not maintained and missing parts the boards use, so not used.
- **CodeMirror, Monaco** code editors: free (MIT), but they would make the first load much heavier on phones; a plain text box with Tab support is enough for board-length programs.
- No online compiler or code-running API (Judge0, Replit, etc.): no outside service, no running cost, no student code leaving our server.

## Fonts

The demo page loads Red Hat Display and Red Hat Text from Google Fonts (SIL Open Font License, free). Code uses the phone's or computer's own monospace font. To be fully self-hosted, remove the two `fonts.googleapis.com` lines in `demo/index.html`, or download the fonts to the server.

## Syllabus

The languages and chapters were chosen from the AKU-EB SSC and HSSC Computer Science syllabus documents (2025), the Sindh board class 10 reduced syllabus and textbook contents, and a BIEK class 12 Computer Science model paper. Only topic names guided which examples and questions to write; no text was copied.
