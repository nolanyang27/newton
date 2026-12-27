# Credits

The code was written for this project, and so was everything you see: the flat scenes are drawn by app/scene.js and the 3D worlds by worlds3d/src. There are no stock images, 3D models, icons or illustration libraries.

## Shipped with the app
| Item | Source | License |
|---|---|---|
| National Park typeface (app/fonts/national-park.woff2) | The National Park Project Authors, github.com/benhoepner/National-Park, packaged by Fontsource (@fontsource-variable/national-park 6.0.0) | SIL Open Font License 1.1, text in app/fonts/national-park-OFL.txt |
| three.js r188, the 3D library inside app/world3d.js | three.js authors, npm three@0.188.0 | MIT, text in worlds3d/THREE-LICENSE.txt |
| Coastlines on the Earth (worlds3d/src/coast.js) | Natural Earth 1:110m land, through npm world-atlas 2.0.2 | Natural Earth is public domain; world-atlas is ISC |

Used to build and test, not part of the app: Playwright (Apache-2.0), JAX (Apache-2.0), NumPy (BSD-3-Clause).

## Data
| Data | How it's used | License |
|---|---|---|
| Quick, Draw! dataset by Google: https://github.com/googlecreativelab/quickdraw-dataset | Pen strokes from "line" drawings, reduced to how far they stray from straight, shake our simulated drawings. "Squiggle", "zigzag" and "circle" strokes serve as lines that follow no law. A small held-out part is in tests/data/, changed as described | CC BY 4.0 |

## Facts in the app
| Fact | Where | Source |
|---|---|---|
| Braking distances 14 m at 30 mph and 55 m at 60 mph (thinking distance not included) | car world | UK Highway Code typical stopping distances, as listed by the RAC: https://www.rac.co.uk/drive/advice/learning-to-drive/stopping-distances . The engine uses brakes of 6.54 m/s², which gives 13.7 m and 55.0 m |
| Free throw: line 15 ft (4.57 m) from the backboard, rim 10 ft (3.05 m) high, hoop center 4.19 m from the line | basketball world | Standard court dimensions |
| Earth-Moon distance 384,400 km; Earth's gravity constant GM 3.986e14 m³/s² | Moon world | Standard values |
| 22% of 135 students drew an arc that then falls straight down | Leaky Push note | McCloskey, Naive Theories of Motion: https://files.eric.ed.gov/fulltext/ED223417.pdf |
| Daniel Santbech's 1561 picture of a projectile going straight, then down, drawn to simplify the calculation | Cartoon Cliff note | Linda Hall Library: https://www.lindahall.org/about/news/scientist-of-the-day/albert-of-saxony/ and Museum of the History of Science, Oxford: https://www.mhs.ox.ac.uk/geometry/cat37.html |
| Galileo described the curve as two motions combined in about 1609 | Our Universe note | Museo Galileo: https://catalogue.museogalileo.it/multimedia/ParabolicTrajectoryProjectilesBis.html |
| Ptolemy: if Earth turned, clouds and things that fly or are thrown would never be seen going east | Left Behind note | Almagest, Book 1, in translation: https://mathshistory.st-andrews.ac.uk/Extras/Ptolemy_hypotheses/ |
| About four in five of 110 introductory physics students believed heavier falls faster | Heavy First note, starting odds | Champagne, Klopfer and Anderson (1980), as reported by Kavanagh and Sneider: https://istardb.org/wp-content/uploads/tainacan-items/1018/19644/Kavanagh_Sneider_2006_Learning-about-Gravity-I-1-1.pdf |
| 30% of 48 college students drew a curved path after the string breaks; 36% had a dropped object fall straight down | Curveball note, starting odds | McCloskey, Naive Theories of Motion: https://files.eric.ed.gov/fulltext/ED223417.pdf |
| 46% of 37 students drew a curve on the string question; 43% drew the straight drop | Starting odds | Donley and Ashcraft (1992): https://link.springer.com/content/pdf/10.3758%2FBF03210922.pdf |
| Apollo 15: 1.32 kg hammer, about 1.6 m, both landed together | Feather world | NASA: https://nssdc.gsfc.nasa.gov/planetary/lunar/apollo_15_feather_drop.html . The engine uses 0.03 kg for the feather; NASA says that figure is probably a typo, so the app shows no feather mass |
| Ground speed at the equator, 465 m/s | Jump world | Earth's equatorial radius, 6,378 km, turning once in 86,164 s; Scientific American gives 460: https://www.scientificamerican.com/article/how-fast-is-the-earth-mov/ |
| Hammer sector 34.92 degrees; athletes let go at about 40 to 42 degrees | Hammer world | Castaldi and others (2022): https://pmc.ncbi.nlm.nih.gov/articles/PMC9008721/ . We chose 29 m/s so that a legal throw goes about 86 m; no air |

The starting odds for the second look are ours, based on the studies above: heavier falls faster 0.65, dropped things lose your motion 0.4, motion keeps its curve 0.35, motion flies outward 0.15.
