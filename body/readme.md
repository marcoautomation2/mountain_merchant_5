# The body

The one body of the bones page and of the controls page: bones, joints, bars, weight, touch and joint friction.
In this folder all the joints are loose. Nothing here holds a shape or moves the body.

- The bones page adds holding a shape and dragging with the mouse.
- The controls page adds a favorite angle for each joint, the look, the hands and the feet.

A 'bone' is one rigid piece. A bone is made of one or more 'tubes', fixed to each other. A tube is a stick with round ends, the only solid shape in the physics.

## Bones

- Pelvis: 1.
- Spine: 10 pieces above the pelvis. 4 for the belly, 3 for the ribs, 2 for the neck, 1 for the head.
- Each arm: shoulder blade, upper arm, elbow, forearm, palm, fingers, thumb.
- Each leg: thigh, knee, shin, ankle, foot, toes.

37 bones, 90 tubes.

## Joints

- A shoulder blade turns forward up to 35 degrees, and not backward.
- The elbow and the knee are short bones with a hinge at each end. Each hinge does half of the fold.
- The foot and the toes are two triangles. The hinge between them is along the side that they share.

## Bars

A 'bar' goes from a point of one bone to a point of another bone. The body has 131 bars.
A bar has a shortest and a longest length. The joints have no other limits.
A bar is two bars with a joint between them. Stretched out they are the longest length, folded back they are the shortest.
A bar is not solid.

- A joint that turns every way has 6 bars in the spine and the wrist, 8 in the hip, 10 in the shoulder.
- One bar of the shoulder stops the upper arm from lying across the front of the chest.
- A hinge has 1 bar. The two hinges of an elbow or a knee share 1 bar.
- A bar from the pelvis to each shin stops a straight leg at 80 degrees from hanging down, in every direction. A bent knee makes it loose.
- A bar from the pelvis to each thigh stops the thigh at 120 degrees from hanging down, in every direction. To go higher, the spine has to bend. Both bars start straight below the hip, so the higher the leg, the longer the bar.
- The whole spine, from the pelvis to the chest, bends at most about 90 degrees forward and twists at most about 60. The head turns at most about 125 degrees from the pelvis. The lowest neck joint bends forward up to 30 degrees, the one above it up to 21, the head up to 23.
- A bar from the pelvis to the inner side of each thigh stops the leg at about 55 degrees to its side.
- A bar between the knees keeps them at most 91 cm apart. It stops straight legs at 80 degrees from each other.

A joint is flat when its bars can not turn it in some direction. Then the same lengths fit two shapes.
In the whole range that the lengths allow, no joint is ever flat: this is proved with a grid of all the rotations and a bound on the change between the points of the grid.
With 3 bars, a joint that turns as much as a hip is always flat somewhere.

## Touch

Every tube blocks every tube of every other bone, also of the bones that share a joint.
The time goes from touch to touch: each step stops before two solids meet.
The solver finds the movement closest to what the weight asks, among the movements where nothing passes through anything.

## Files

- `tree.js`: the bones, their tubes and their weights.
- `bars.js`: where each bar starts and ends, its shortest and its longest length.
- `body.js`: the loose body, moving from touch to touch.
- `contact.js`: where two solids are near each other.
- `system.js`: the solver.
- `soup.js`: the solid shapes of the world.
- `vec.js`: vectors and numbers.
