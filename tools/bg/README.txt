Product cut-outs (assets/p/cut). Needs: npm i @imgly/background-removal-node sharp (run from a folder that has them).
1. node up.js <site> in ids...   3x PNGs
2. node run.js in out ids...     AI matte (M=small env for the small model)
3. node post.js out <site>/assets/p/cut ids...   firm matte, fill silhouette
4. node poly.js in <site>/assets/p/cut   hand-traced: 12-lx500 e-2218 g-series aarow-1
5. node logo.js <site>/assets/p <site>/assets/p/cut logo-vortech logo-turbosonic
