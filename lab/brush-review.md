# Brush visual review

A check marks a first visual review on synthetic strokes. It does not imply every preset changed or received individual user approval. Related styles live inside the selected brush.

## Approved designs

Colored Pencil, Marker, Pen & Ink, Wax Crayon, Oil Paint, Watercolor, Pastel, Airbrush, Gouache and Calligraphy. Calligraphy keeps A2 Soft Italic as default with B2 Broad Edge and C2 Pointed Pen.

## Studio decisions

- Charcoal defaults to Pressed, with Vine and Broad Side available. In the sunset comparison, the first Pressed pass was too close to wax. Darker, less saturated color and a softer powder edge distinguish it at page scale.
- Classic media use a continuous contact area for dry pigment, washes and nibs. The watercolor rim follows the outer edge. Pigment pickup samples the previous paint frame in the direction of travel and stops at region boundaries. Bloom and pickup are visual approximations without a drying clock.
- Metals and gloss use highlights that follow the stroke on polished surfaces. Keep separate chips, sequins and facets for decorative finishes.
- Nature uses tapered strands for coats, connected sprigs, layered petals and finer frost. Keep individual leaves, snowflakes and harvest accents recognizable.
- Cozy textures retain repeating patterns for fabric and stitches. Reduce mortar contrast and connect icing and jam highlights. Vary the spacing of marshmallows.
- Whimsy keeps intentional repeated motifs. Alternate paw prints and improve the spacing of candy and small details.
- Light effects keep freehand animation. Root steam trails at the stroke and interpolate neighboring aurora colors. Inspect on dark backgrounds so pale particles remain visible.

## Reproducing the comparison

With the local module server running on 4213, run `node lab/families.mjs <kit> chromium` and repeat with `webkit`. The six sheets in `.scratch-qa` cover 163 variants and presets, including 10 timed effects. Static strokes must produce visible marks with and without a mask and stay inside locked regions. A separate oil pastel crossing tests directional pickup. The landscape replays one synthetic scene through six default brushes. Use `node lab/materials.mjs <kit>` with the isolated guest build on 4211 for the studio controls and persistence.

## Classic Media

- [x] **Highlighter and marker accessories** - Chisel Highlighter, Alcohol Blender, Studio Chisel Marker
- [x] **Stipple and crosshatch** - Fine Stipple, Pen Crosshatch
- [x] **Watercolor effects** - Watercolor Splatter, Wet-on-Wet Watercolor, Watercolor Backrun
- [x] **Multicolor pencil and chalk** - Multicolor Pencil, Soft Chalk Pastel
- [x] **Sumi-e ink** - Sumi-e Ink Brush
- [x] **Dry bristle and tempera** - Dry Bristle Brush, Storybook Tempera
- [x] **Linocut** - Linocut Woodblock
- [x] **Portrait and animal details** - Soft Cheek & Skin Glaze, Velvet Skin Shading, Sun-Kissed Freckles, Juicy Lip Gloss, Fine Critter Whiskers

## Metals and Patina

- [x] **Metal surfaces** - Liquid Chrome, Brushed Metal, Weathered Rust, Rose-Gold Champagne, Burnished Copper, Brass Sleigh Bells
- [x] **Leaf and gilding** - Gold Leaf, Gilded Foil Calligraphy
- [x] **Foil and prism** - Iridescent Foil, Holographic Prism, Y2K Rainbow Foil
- [x] **Pearl and sequins** - Iridescent Pearl, Iridescent Sequins
- [x] **Glass, enamel and gloss** - Glossy 3D Enamel, Stained Glass, Metallic Sealing Wax, Wet Puppy Nose Sheen, Cellophane Candy Wrap

## Nature and Weather

- [x] **Greenery** - Lush Grass, Pine & Foliage, Evergreen Pine, Holly & Berries, Mistletoe & Pearl Berries, Frosted Eucalyptus, Festive Poinsettia
- [x] **Woodland and harvest** - Autumn Maple Leaves, Rustic Pinecone Scales, Nordic Birch Bark, Ribbed Pumpkin Gourd, Autumn Oak Acorns
- [x] **Snow and ice** - Fresh Snow, Window Frost, Frosted Windowpane, Crystalline Icicles, Crystal Snowflakes
- [x] **Sky** - Soft Clouds, Midnight Starfield
- [x] **Hair, fur and bedding** - Plush Fur, Silky Portrait Hair, Sleek Dachshund Coat, Fluffy Hamster Plush, Hamster Straw Bedding, Mackerel Tabby Stripes
- [x] **Halloween details** - Midnight Bats, Gossamer Cobweb

## Cozy Textures

- [x] **Knitting and stitching** - Knit Sweater, Delicate Lace, Embroidery Stitch, Chunky Cable-Knit Braid, Sweater Cuff Ribbing
- [x] **Fabric and leather** - Soft Plaid, Plush Velvet, 2000s Tartan Flannel, Fluffy Sherpa Fleece, Indigo Denim Twill, Ribbed Corduroy, Sheer Tulle Mesh, Curly Shearling Collar, Nubby Boucle Wool, Pebbled Saddle Leather, Y2K Pleated Plaid
- [x] **Wood and masonry** - Wood Grain, Cozy Hearth Brick, Snowy Cobblestone, Hearth River Stone
- [x] **Icing and toppings** - Royal Icing Piping, Bakery Sprinkles, Coarse Sugar Crust, Piped Buttercream, Glossy Royal Icing, Chocolate Drizzle, Salted Caramel Glaze, Whipped Cream Puffs, Berry Jam Preserve, Toasted Meringue, Cocoa Marshmallows
- [x] **Baked textures** - Gingerbread Crumb, Cinnamon Roll Swirl, Flaky Pastry Crust, Cookie Crumb Dust

## Whimsical Accents

- [x] **Floating shapes** - Floating Hearts, Falling Petals, Dreamy Bokeh, Festive Confetti
- [x] **Ribbon and trim** - Satin Ribbon, String of Pearls, Sparkling Garland Tinsel, Satin Gift-Wrap Bow, Candy Corn Ribbon
- [x] **Candy and Halloween** - Peppermint Swirl, Peppermint Pinwheels, Mini Witch Hats
- [x] **Retro accents and doodles** - 2000s Jelly Neon, 2000s Halftone Dots, Tiny Paw Prints, 2000s Glitter Gel Pen, Puffy Star Stickers, Retro Checkerboard, Notebook Doodle Hearts

## Light FX

- [x] **Gel, glitter and sparkle** - White Gel Pen, Diamond Glitter, Starlight Sparkles, VHS Chromatic Sparkle
- [x] **Glow and highlights** - Light Glow, Warm Hearth Rim Glaze, Sunlit Bloom Glaze, Storybook Eye Shine, Warm Lantern Glow, Jack-o-Lantern Glow
- [x] **Fire, lights and steam** - Candle & Hearth Fire, Twinkling Fairy Lights, Cozy Cocoa Steam
- [x] **Water, butterflies, snow and aurora** - Water Ripples, Fluttering Butterflies, Drifting Snowfall, Northern Lights

## Separate studio tool checks

Color Blender, Tap-to-Fill Bucket, Soft Eraser, Color Picker
