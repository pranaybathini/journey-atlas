# Examples

| Route | What it shows |
| --- | --- |
| `/` | The sample journey with the pet chooser (`/pets`). |
| `/tanjiro` | A six-chapter route through Japan with a different pet, baked close-ups of each stop, and the `fit` overview. Add `?theme=night`, `?renderer=flat` or `?terrain=0`. |
| `/edge` | Poles, the date line and the equator. |

## The Tanjiro example's local files

Tanjiro is a licensed character and the baked imagery is about 9 MB, so neither is committed
(see `.gitignore`). Without them `/tanjiro` still loads: the globe is plainer and the narrator
has no sprite. To get them:

```sh
# the pet: a folder with pet.json and spritesheet.webp
mkdir -p public/pets/tanjiro   # put the pet's files here
mkdir -p public/pets/tanjiro-example
echo '{"pets":[{"id":"tanjiro","name":"Tanjiro","path":"../tanjiro/"}]}' > public/pets/tanjiro-example/index.json

# the imagery: bakes sharp close-ups around the example's stops (needs: pnpm add -D sharp)
pnpm exec journey-atlas bake content/tanjiro.json --out public/journey/tanjiro --public-path /journey/tanjiro --no-earth
```
