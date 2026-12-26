# LightRig

A 3D studio lighting simulator. Place a key, fill, rim and backdrop light around a marble bust, read the exposure in false color, and export a shot sheet.

    npm install
    npm start        # http://localhost:3000 (set PORT to change it)

Open this URL in your browser. Only this computer can reach it; set `HOST=0.0.0.0` to let other devices in, for example on a web host. To use another static server, serve the entire `public` folder, including `public/vendor`. Browser modules require HTTP, so opening `index.html` as a local file will show a link to the running app.

- Drag a lamp to move it, hold Shift to change its height, or use the sliders.
- Six presets, undo and redo, and the setup is kept in this browser.
- Export: printable shot sheet with an overhead plan, PNG frame, or a JSON setup that can be opened again.
- Shortcuts: `1`–`4` pick a light, `V` on/off, `M` image mode, `R` reset the camera, `S` spin, `G` equipment.

Lights use adjustable falloff, with inverse-square as the default. The key-to-fill ratio estimates relative output at the aim point, and the analyzer shows simulated levels from the rendered image.

The [Marble Bust 01](https://polyhaven.com/a/marble_bust_01) model and textures are by Rico Cilliers via Poly Haven (CC0).

Code is in `public/modules/light-rig`: `rig.js` (state and presets), `studioScene.js` (3D set), `fixture.js` (lamp models), `analyzerPass.js` (exposure and false color), `sheetExport.js` (exports), `main.js` (interface).
