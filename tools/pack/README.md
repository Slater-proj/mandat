# Packing people, materials and skies

Everything the hands-on modes download (`packages/client/public/real`) comes out of these scripts. They are not needed to
play, build or deploy: run them only to add a person, a movement or a material. Sources and licences are listed in
`packages/client/public/real/CREDITS.md`.

```sh
git clone https://github.com/microsoft/Microsoft-Rocketbox   # 2.5 GB
cd tools/pack && npm install
node people.mjs <Rocketbox> <out>/people                      # bodies, skeletons, clips
node steps.mjs <Rocketbox> <out>/people/moves.bin              # setting off, stopping, turning (after people.mjs)
python3 -I skins.py <Rocketbox> <out>/people people.txt       # atlases of colour and relief
node lods.mjs <out>/people                                    # lighter lists of triangles, for the street and the roofs
python3 -I tones.py <out>/people/ ../../packages/client/src/view/tones.ts   # average colours, for the portraits
python3 -I surfaces.py <materials> <out>/mat                  # 16 surfaces, order shared with view/real.ts
python3 -I skies.py <skies> <out>/sky                         # 4 skies, sun turned to the middle
```

`people.txt` lists the people and their kind, `moves.txt` the clips and their names (see `ACTS` in `view/cast.ts`).
