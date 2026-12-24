# Deep Space Nine, the Danube-class runabout and Enterprise-D studies

**[Download the models, studies and offline viewers (ZIP)](https://github.com/glennmatlin/star-trek-reconstruction/archive/refs/heads/development/portable-studio.zip)**

**[Develop from a clean checkout](DEVELOPMENT.md)** · [DS9 handoff](START-HERE.md) · [Enterprise-D handoff](enterprise/README.md) · [Reference and reuse guide](SOURCES.md)

For *The Next Generation*, open [the Enterprise-D study](enterprise/README.md). I included editable Blender measurement guides, an offline ruler, an index of 42 decks and three original ship concepts. The Enterprise-D itself is still at the measurement stage. Open `enterprise/Study.html` after extracting the ZIP.

Unzip the download and double-click **Explore.html**. You can orbit the station, walk the Promenade, take the pilot seat and fly a runabout. I tested both viewers offline in Chrome. They use WebGL 2 and run directly from the extracted folder.

![Station 118 in the offline explorer, with the orbit, walk and runabout controls visible](previews/station.jpg)

## Your first visit

- **Explore the station.** Drag to orbit, scroll to zoom and double-click a part to inspect it. Try the Docking Ring and Pylon views along the bottom.
- **Take a guided tour.** Choose **Full visit** or press **J**. Press **H** for the controls and shorter tours.
- **Go inside.** Choose **Walk** to enter the Promenade. Press **O** to return to orbit.
- **Fly the runabout.** From orbit, select **Runabout 09**, then **Helm A** and **Take pilot seat**. Choose **Launch runabout** to fly manually or **Fly circuit** for a guided orbit. Press **V** to switch between cockpit and chase views.

## Inspect the runabout

Open **Runabout.html** for a closer look at the bow, roof, nacelles and curved aft glazing. Drag to orbit and use the camera buttons to inspect individual details. Select **Port hatch** and **Open port hatch** to see the door slide. **Ship emitters** switches the running lights.

![Runabout 09 in the interactive inspector with the wing panels, recessed windshield and nacelles visible](previews/runabout.jpg)

## Edit the models in Blender

Both exterior models include their textures. I checked them in Blender 5.2.2 LTS. Use Material Preview to inspect the paint and relief. If Blender opens with your own viewport settings, press Home to frame the model. For the station, increase the viewport’s Clip End to 20,000 m if you see clipping.

| File | Contents |
| --- | --- |
| [Station.blend](Station.blend) | Station 118, the complete exterior with 1,127 mesh objects and 23 packed images. |
| [Danube.blend](Danube.blend) | Runabout 09, the complete exterior with 211 mesh objects, 13 packed images and 13 inspection cameras. |
| [Explore.html](Explore.html) | The interactive station, walkable areas and flyable Runabout 09 in one offline file. |
| [Runabout.html](Runabout.html) | The standalone runabout inspector, including close-up views and the movable port hatch. |

For a single file, open its link above and choose **Download raw file** on GitHub. On macOS or Linux, you can verify the extracted files with `shasum -a 256 -c SHA256SUMS`.

The browser uses lighter geometry and includes the working interior routes and flight controls. The Blender files focus on the exterior models. Many interiors are still in progress, and some hidden details are estimates. The [docking jaw study](Docking-study.md) shows how I checked a smaller part against its outline and cross section.

## Change the models and rebuild the viewers

I use the [editable runabout builders](studio/danube/README.md), [station maps and castings](studio/station/README.md) and [rack, receiver and wing controls](studio/models/README.md) on separate copies of the shipped scenes. The [browser source and tests](explorer/README.md) cover the compact station, interiors, runabout and flight controls. The [export workflow](DEVELOPMENT.md#transfer-a-model-edit-to-the-browser) shows which edits transfer between the two.

I also made a [separate upper core](Station-core-study.md) from three museum views. It is a shape study. The two complete station models retain their existing core.

## Build a wing and nacelle

[Follow the runabout construction study](Runabout-study.md) to import four editable shells, change the shoulder slope and rebuild both sides from the section tables.

## Continue the project

Start with the [project handoff](START-HERE.md) and the project skills for [Blender production](.claude/skills/blender-production/SKILL.md) and [tracing an object](.claude/skills/trace-object/SKILL.md). The tracing example runs with Node.js. For the optional library of 50 specialist guides, follow the [verified installation steps](.claude/skills/blender-production/references/specialists.md#verify-and-restore). The helper fetches five pinned public source revisions and checks the selected files. Their original licenses stay with them. Local tools and scratch files stay outside Git.

## Student project and reuse

I built this independent, unofficial student project to study architectural reconstruction. It has no affiliation with or endorsement from the owners of Star Trek or Deep Space Nine. The models are my reconstructions. The reference photographs, drawings, other artists’ models, source footage, music and private production history are excluded from this download.

You can study, adapt and share my original contributions for free for **noncommercial use** under the [project license](LICENSE.md). Credit the project, keep the applicable notices and identify changes. Original artwork, geometry and documentation use [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). The software has separate [noncommercial terms](LICENSE.md#original-software). Third-party libraries and fonts retain their own licenses, included in the viewers.

These permissions cover only rights I can grant. They do not grant rights in the underlying franchise, designs or trademarks.
