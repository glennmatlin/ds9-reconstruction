# How I measured the station core

The upper core in Station 118 reads as a wide dome with a low rail on top. The filming miniature has a shallow skirt that narrows to a tall drum, with upright buttresses that turn in over the roof. I checked this before adding any more surface detail, because panel lines on the wrong outline would all have to move later.

This is a separate model for judging shape and detail. It isn't part of [Station.blend](Station.blend) or the browser viewer yet.

## What I measured

I used three openly licensed photographs of the miniature on Wikimedia Commons. I fitted the profile to [the close-up](https://commons.wikimedia.org/wiki/File:Deep_Space_Nine_filming_model_-_Star_Trek_-_Exploring_New_Worlds_Exhibit_at_the_Henry_Ford_Museum,_Dearborn,_Michigan_-_49785774476.jpg) and [the whole-station view](https://commons.wikimedia.org/wiki/File:Deep_Space_Nine_filming_model_-_Star_Trek_-_Exploring_New_Worlds_Exhibit_at_the_Henry_Ford_Museum,_Dearborn,_Michigan_-_49785772831.jpg), then checked it against [an oblique view](https://commons.wikimedia.org/wiki/File:Deep_Space_Nine_filming_model_-_Star_Trek_-_Exploring_New_Worlds_Exhibit_at_the_Henry_Ford_Museum,_Dearborn,_Michigan_-_49785246638.jpg) that I kept out of the fit.

| Edge | Radius, m | Height, m |
| --- | --- | --- |
| Skirt foot | 123.7 | 52.0 |
| Drum foot | 73.9 | 73.8 |
| Sill top | 68.7 | 79.2 |
| Drum top | 62.2 | 97.7 |

The skirt is a shallow curve, about 35 degrees at the foot and nearly flat at the drum. It carries six slatted ramps on the pylon axes and the axes between them, with five round covers between each pair. The drum has ten buttresses and five pointed ports in each bay.

The close-up also shows raised rails and slats on the ramps, a dark socket around each cover, plate seams that fade out just above the covers, and a thick parapet between the buttresses. I modeled these after the outline was settled.

I later corrected the roof, which I had closed by mistake. It slopes down to a sunken well around the neck. I also added the wall and roof joints and the row of low arches at the drum foot.

On the oblique view the skirt foot, drum foot and drum top miss by 1.2 m at the median and 3.6 m at worst. The skirt outline between them misses by about 2 to 5 m.

## What is still an estimate

- The 143 m rim comes from my station model and sets the scale. If the rim is wrong, every radius here is wrong by the same proportion.
- I estimated the buttress outline from one side view. The parapet depth, ledge seams, well floor and all hidden faces are judged by eye. No photograph I have shows the well floor.
- The slat count, about 14 on each ramp, comes from one photograph.
- The ports are recesses 1.3 m deep with a closed back. They have no glazing or light yet.
- The model includes the plain column under the operations tower, but not the tower itself. The photographs put the tower's wide disc near 129 m, about 5 m higher than on my station model.

## Try it

Import [the core model](models/station-core.obj) as Wavefront OBJ with Z up, Y forward and splitting by object enabled. It uses the same origin and metres as the station.

Change a row in [the section tables](src/station-core-sections.mjs), then run `node build.mjs` and `node --test tests/*.test.mjs`. The tests check that each of the 410 solids closes and faces out, that the drum and buttresses sit on the skirt, and that the ports cut into the drum wall without breaking it.
