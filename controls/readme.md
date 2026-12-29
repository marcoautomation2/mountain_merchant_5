# Looking, arms and legs

The body of the bones page, belly up, in the world with the obstacles.
The mouse bends the spine and the neck, then folds the hips.
The head carries the camera.
The two mouse buttons are the two arms.
The keys A and D are the two legs.

## Bars

Every joint has a favorite angle and a strength, in Nm.
The strength is the same at any distance from the favorite angle.
All the bars of one joint together never turn the joint with more than its strength.
It fades only in the last 4 mm of the length of the bar, so the bar stops without overshooting.

A bar does one of three things:
- keep the favorite angle;
- change the favorite angle over time;
- relax: the strength fades and the favorite angle follows the real angle.

The strengths come from what a fit man can do:
- shoulder and elbow 73 Nm: he holds 10 kg with a straight arm;
- wrist and fingers 16 Nm: he hangs from his hands with a 15 kg backpack;
- hip and knee 150 Nm: he barely stands up on one leg;
- ankle 150 Nm, forward and sideways, toes 16 Nm;
- spine 176 Nm and neck 50 Nm: measured values.

The weights of the body are those measured on men: each thigh 14.2 percent of the body, each shin 4.3, each foot 1.4, trunk 43.5, head and neck 6.9.
Each boot adds 1.5 kg.
Source: https://pmc.ncbi.nlm.nih.gov/articles/PMC9602786/table/healthcare-10-02054-t005

The whole body together never uses more than 600 Nm: he stands up from a deep squat with a 15 kg backpack.
The pieces of the belly and of the ribs count once, because one long muscle moves them.
The pieces of the neck count once too.

The mouse changes the favorite angles of the spine.
When the spine is fully bent forward, more movement down folds the hips and keeps the knees as they are.
The look folds the hips of relaxed legs with their full 150 Nm, forward only: a hip already more folded than the look asks is free.
A leg in grab or close keeps its own shape, and the look adds its fold to that shape.
More movement up does the same backward: it opens the hips first, then straightens the spine.
One look always gives one shape.
The spine relaxes when the mouse is still for half a second.

The favorite angle never gets far from the real angle: when the ground stops the spine, the rest of the mouse movement is lost.

## Arms

An arm is open, grab or close.
A tap changes open to grab, or to close when the hand finds nothing to grab.
A tap changes grab and close to open.

Holding the button of an open arm shows the green mark.
The release moves the arm: the favorite angles go from the present shape to a shape with the hand on the mark.
The way passes through a middle shape when the direct way is not free.
The armpit way is one of them: elbow out, the hand turns under the armpit, then the arm extends.
All the ways are judged the same, floor included, and the first free one is used, or the one with the most room.
A way is judged between its two ends: what the hand touches at the start and at the end does not count.
The favorite angles wait for the real arm.
The arm keeps its shape for 1.5 seconds, then the shoulder relaxes, and 0.2 seconds later the elbow.

The grip is four elastic tendons.
Each tendon goes from a corner of the palm to a point of the ground, 3 cm further out on the diagonal.
A tendon only pulls.
The hand can move and turn a little while it holds.
At every step each tendon moves a small part of the way to where a new grab would put it.
So under a strong pull the hand slides slowly and settles.

Holding the button of an arm in grab or close contracts the arm, then extends the arm.
The strength of an arm in grab falls when the force on the hand comes near the most the hand can hold.
The grab opens at 0.75 times the weight of the body, pulling away or sideways.
The push of the ground on the same hand is subtracted from the pull away.

## Legs

A leg is open, grab or close, like an arm.
The grip of the sole is four elastic tendons, 4 cm long, starting 3.5 cm further out than those of the palm.
The foot grabs only ground up to about 40 degrees steep.

'Looking ahead' is a look that needs only the neck.
While looking ahead, an open foot that touches the ground grabs, and holding the key of a foot in grab opens the foot and aims.
After a tap opens a foot, the foot does not grab by itself for 1.5 seconds.
While looking down, holding the key of a leg in grab or close contracts the leg, then extends the leg.
The contraction ends when the leg makes no progress for 0.4 seconds.

The ankle of a foot in grab keeps the knee up: it turns the shin toward vertical, forward and sideways, with 150 Nm.
Nothing else keeps the balance.

When a leg contracts, the knee goes to the chest. When it extends, the thigh goes in line with the trunk.

An open leg relaxes 1.5 seconds after its movement: first the knee, then the hip.

## Files

- `body.js`: the bars and the movement from touch to touch.
- `person.js`: from the mouse to the favorite angles of the spine and of the arms.
- `arm.js`: the shape of an arm that puts the hand at a given place.
- `leg.js`: the shape of a leg that puts the foot at a given place.
- `bars.js`, `tree.js`: the bones and the shortest and longest length of each bar.
- `record.js`: the copied state.
