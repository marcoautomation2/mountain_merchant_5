# Only the bones

The body without muscles: bones, joints, tendons, weight, touch and friction.

See: https://marcoautomation2.github.io/mountain_merchant_5/bones/

A 'bone' is one rigid piece. A bone is made of one or more 'tubes', fixed to each other. A tube is a stick with round ends, the only solid shape in the physics. The page draws exactly these tubes.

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
- A limit is a wall: near it, the solver allows only the speeds that do not pass it.
- Each thigh has two tendons. They go from the pelvis to the knee.

## Touch

Every tube blocks every tube of every other bone, also of the bones that share a joint.
The time goes from touch to touch: each step stops before two solids meet.
The solver finds the movement closest to what the weight asks, among the movements where nothing passes through anything.
