# Optional local maps

The game needs no art files. If you have generated custom maps in `C:\AI PBR Creator`, copy `floor_depth.png` (height/displacement) and/or `metal_normal.png` (tangent-space normals) into **this folder**, and serve the project root using Vite or Python. All other textures stay procedural. With missing files, bad images or `file:` URLs the built-in canvas maps remain active. Browser sandboxing prevents direct inspection of other local folders.
