# Looking, arms and legs

The body of the folder `body`, the same as in the bones page with all the joints loose, in the world with the obstacles.
The game starts belly up.
The start 'Upright' has both feet in grab, and the abs and the knees tense as after standing up with the mouse.
The mouse bends the spine and the neck, then folds the hips.
The head carries the camera.
The two mouse buttons are the two arms.
The keys A and D are the two legs.

## Bars

Every joint has a favorite angle and a strength, in Nm.
The strength is the same at any distance from the favorite angle.
All the bars of one joint together never turn the joint with more than its strength.
A joint far from its favorite angle turns toward it at one speed, the same for all joints: 3 radians per second.
In the last 0.6 radians it slows down, so it arrives without passing the favorite angle.

A bar does one of three things:
- keep the favorite angle;
- change the favorite angle over time;
- relax: the strength fades and the favorite angle follows the real angle.

The strengths come from what a fit man can do:
- shoulder and elbow 73 Nm: he holds 10 kg with a straight arm;
- wrist and fingers 16 Nm: he hangs from his hands with a 15 kg backpack;
- hip 150 Nm;
- knee 300 Nm: looking down lifts him from sitting to straight legs;
- ankle 150 Nm forward, 35 Nm sideways, toes 16 Nm;
- spine 176 Nm and neck 50 Nm: measured values.

The weights of the body are those measured on men: each thigh 14.2 percent of the body, each shin 4.3, each foot 1.4, trunk 43.5, head and neck 6.9.
Each boot adds 1.5 kg.
Source: https://pmc.ncbi.nlm.nih.gov/articles/PMC9602786/table/healthcare-10-02054-t005

The whole body together never uses more than 1300 Nm: both knees, both hips and the trunk can push together.
The pieces of the belly and of the ribs count once, because one long muscle moves them.
The pieces of the neck count once too.

The mouse turns the view: left and right around the top of the head, up and down around the line between the ears.
Each turn goes through a chain, from the top. A part of the body moves only when the parts before it can not do the turn:
1. the neck goes back toward straight;
2. the trunk goes back toward straight;
3. the neck bends;
4. folded hips open, until the pelvis is upright;
5. the trunk bends;
6. the abs turn the pelvis over both thighs, with 176 Nm for each hip;
7. the knees of the open legs unfold, with 300 Nm each, up to straight legs. The look never moves the knee of a leg in grab or close.

A part passes the turn on when its bars are at their end, or when it pushes for 0.4 seconds without moving.
A turn to one side turns the trunk and leans the trunk to that side: looking left stretches the right abs.
A movement to the side does not change how much the spine bends forward, and a movement up or down does not change how much the spine turns to the side.
The abs hold the pelvis from the moment they work, or from the moment the back goes straight. From the moment the abs turn the pelvis, the knees hold against folding. All of them relax with the spine.
While a leg is not relaxed, the leg keeps its own shape, and the look turns that shape together with the pelvis.
The spine relaxes when the mouse is still for half a second.
A green command wins over the mouse: while a limb follows a green command, the mouse moves only the neck. The same holds while a limb extends or contracts.

The trunk adjusts itself while the mouse moves, using the hips.
The 'trunk line' goes from the pelvis to the start of the neck. Its uprightness is the sine of its angle with the ground, 0 when it is horizontal or upside down.
- Only a back bent backward gives its bend to the hips: the back gets straighter, the pelvis turns by the same amount, and the view stays the same.
- The back gives at most 0.5 times the mouse movement times the uprightness. Lying down the back only arches; upright the hips take a part of the arch.
- When the hips can not follow, the back keeps its bend.
These two adjustments pull with the strength of the abs times the uprightness. When the chain uses the abs, the abs have their full strength.

The head adjusts itself, using only the neck.
The 'head line' goes from the tip of the chin to the point where the forehead meets the hair: it is vertical when a standing person looks straight ahead.
The uprightness of the head is the sine of the angle between the head line and the ground: 1 for a vertical head line, 0 for a horizontal or upside down one.
- While the mouse moves, the head levels the ears, by at most 4 times the mouse movement times the uprightness. The view direction does not change.
- When the chest turns without the mouse, the head line goes toward vertical, by at most 2 times the turn of the chest times the uprightness. The adjustment fades as the spine relaxes.

The mouse moves the favorite angles, and the body never moves them back while the look is in use.
A favorite angle does not go further than 0.15 radians from the real angle: the rest of the mouse movement is lost.

## Arms

An arm is open, grab or close.
A tap changes open to grab, or to close when the hand finds nothing to grab within 10 cm.
When the hand does not touch that thing yet, the tap starts the same movement as a green mark on the nearest point of that thing, and the hand grabs as soon as the palm touches. If the palm can not get there, the tap tries points 5, 10, 15 and 20 cm nearer to the body. If the palm can not get there either, the arm stays open.
A tap changes grab and close to open.

Holding the button of an open arm for more than 0.18 seconds, longer than a tap, shows the green mark.
The green mark of a hand moves along the line from the hand to the looked point. When the looked point is out of reach, the line goes to the last point of the aim line that the arm can reach.
The green mark starts at that moment, 55 cm behind the hand, or nearer when the arm can not reach that far back.
The green mark moves at 1.1 meters per second: it needs 0.5 seconds to come over the hand.
The green mark stays visible after the release, until the hand arrives or relaxes.
The release starts the movement.

The way of a hand or foot is searched, not chosen from a list:
- 200 shapes of the limb, always the same, are the possible stops of the way, and half of those of an arm lie near the plane of the trunk;
- first the program looks for final shapes with the hand on the mark that touch nothing, also with the trunk leaning up to 0.8 radians;
- for a leg, the lean moves the pelvis: around the chest, or around the hip of the other leg when the foot of the other leg is in grab, so the side of the pelvis of the moving leg can go down;
- when the foot of the other leg is in grab, that standing leg can also move: its shin leans up to 0.3 radians forward or 0.15 back, and its knee folds a little more, but only as far as three quarters of the strength of the knee can carry the body;
- a foot passes at least 3 cm above the ground in the middle of its way;
- final shapes with the same lean are tried together, starting from the best final shape; then the program takes the shortest way through the stops that touches neither the body nor the ground;
- folding the limb a little costs less than going around;
- another open limb in the way is moved aside, unless a way around it is about as short;
- when no final shape is possible, the end is the free stop nearest to the mark.
The search is spread over several steps, so the picture does not stop.
While the trunk leans, the neck turns back, so the eyes stay on the same point.
The time of a movement comes from the weight and the strength of the limb.
The hand keeps its target until the arm relaxes.

The grip is four elastic tendons.
Each tendon goes from a corner of the palm to a point 3 cm further out on the diagonal and 3 cm under the surface.
A tendon only pulls.
The hand can move and turn a little while it holds.
At every step each tendon moves a small part of the way to where a new grab would put it.
So under a strong pull the hand slides slowly and settles.

Holding the button of an arm in grab or close shows a bar in the box of that arm, at the bottom right of the screen. The arm does not move yet.
The top of the bar is the fully extended arm, the bottom is the fully contracted arm. The level is the distance between shoulder and wrist.
The bar starts from the last chosen level, goes up, then down, then up again. From bottom to top it takes 1.5 seconds. It is slower near the two ends.
The bar is always visible. In grab and close it shows the chosen level, in open the present level. A line shows the present level in every mode.
The release gives the command: the arm extends or contracts to that level. Its mode, grab or close, stays the same.
The shoulder blade is part of the arm: forward with an extended arm, back with a contracted arm.
The grab opens at 0.75 times the weight of the body, pulling away or sideways.
What counts is the force of the whole arm on the ground: a forearm pressing on the ground is subtracted from the pull of the hand.
The push of the ground on the same hand is subtracted from the pull away.

## Legs

A leg is open, grab or close, like an arm.
The foot grabs only ground up to about 40 degrees steep.

A foot grabs only with a tap, never by itself.
The 10 cm of the tap are measured from the middle of the sole.
Holding the key of a leg in grab or close shows the same bar in the box of that leg, and the release gives the same command. The level is the distance between hip and ankle.
The hip is part of the leg: a contracted leg folds the hip, an extended leg opens it. After the command, the abs keep that fold, until the mouse changes it.

A foot in grab is nailed to the ground, and the shin, the ankle and the toes are nailed with it.
In 2 seconds, starting slowly, the sole becomes flat on the ground and the shin goes to its place.
The shin follows its place at most at 0.6 radians per second.
The place of the shin depends only on the fold of the knee, the angle between the thigh and the shin.
Straight leg: the shin is vertical. Knee folded 137.5 degrees or more: the shin leans 47.5 degrees forward, so at 137.5 the thigh is horizontal. In between, the lean grows in proportion to the fold.
A green command of the other leg moves this place forward or back, and the place stays there when the command ends. The place goes back to normal when the key of this leg is held, or when this foot grabs again.
While a green command moves the other leg, the hip and the knee of the standing leg follow that command.
An ankle bends at most 47.5 degrees, exactly what this needs on flat ground. Uphill the ankle stops the lean earlier.
When both feet are in grab and the bar between the knees would be too long, the two places move toward each other, until the bar fits. The ankles turn as little as possible for this.
Every step of the simulation moves the shin a little toward that place and nails it there.
The other movement left is a turn around the vertical line through the ankle. The friction of the sole brakes that turn.
While the foot turns, the nail keeps every part of the foot at least 3 mm above the ground, and the ground stops a turn that would push the foot inside.
The nails use no strength of the body.
The shin can also lean sideways, away from its place, so both legs can reach the pelvis when the feet are wide apart. A magical force brings it back: at 10 degrees it is 275 Nm.
The speed of a nailed shin is decided once per step of the simulation.
No force opens a foot in grab: only a tap, or a step, opens it.
If the body can not follow, that small move is refused: the shin stays nailed where it is, and the next step tries again, slowly.
The small correction that keeps a nailed shin exactly in its place is refused in the same way.
A move is impossible when a bar or a touch would need a push of more than 500 newton seconds.
Nothing else keeps the balance.

A command ends when the limb makes no more progress.
A limb in open relaxes 1.5 seconds after its command ends. A leg relaxes first the knee, then the hip.
A limb in grab or close never relaxes: it stays at the chosen level. If a weight moves it away, it goes back as soon as its strength is enough.
A tap that closes or grabs chooses the present level.
The hip of a leg in grab or close stays where it is, until the look or a command moves it.
A knee extends or contracts at most at 1.5 radians per second, an elbow at 3.
While the button of the green mark is down, a limb that is not relaxed yet does not relax. The release moves the limb from there to the new target.

## Auto

The auto player presses and releases the two leg keys, and moves the mouse. It does nothing else.
It reads where the body is: the feet, the hips, the head, the green mark and the bars.
Stand up: aim both feet near the butt with one look while the back comes up, wait until the feet are on the ground, grab, place again a foot that is more than 20 cm from its place, both bars to the bottom, both bars to the top, look up to straighten the back.
If he is not up: open both feet, no key and no mouse for 4 seconds, then try again, at most 6 times.
One step: tap the rear foot open, aim it 25 cm past the other foot, tap to grab, bar to the top.
The place of the foot is never farther than the leg reaches.
Standing: small looks to the left and to the right, no key.
Without nails, before a step: it looks near its feet and shortens the standing leg a little with the bar, until the weight is over the standing foot.
It can not turn over from belly down.

## Magic pelvis
In the page `../pelvis/` a foot in grab is held by tendons, as without nails, and a force acts on the pelvis.
The force starts when both feet are in grab and the line from the pelvis to the shoulders rises more than about 24 degrees. It stops when no foot is in grab.
The force moves the pelvis so that the centre of mass is over the middle of the feet in grab: two feet, or one.
The height: the highest place where the distance from hip to ankle of each leg in grab is at most the one of its bar.
While the other foot goes to its mark, the pelvis goes down with it, just enough to reach the mark.
The force carries the weight, plus 4000 N for each m/s of missing speed, at most 1.5 times the weight along each axis. The pelvis moves at most 0.7 m/s.
Knee and ankle of a leg in grab are free. The hips keep the pelvis upright, bent forward by the mouse and by the squat, and turned as the feet.
When both feet become in grab, both bars go to the top.

## Files

- `angles.js`: the favorite angle and the strength of each joint.
- `person.js`: from the mouse to the favorite angles of the spine and of the arms.
- `foot.js`: how a foot in grab holds the ground: the nail. `../no_nails/foot.js` takes its place in the page without nails, `../pelvis/foot.js` in the page with the magic pelvis.
- `auto.js`: the auto player.
- `arm.js`: the shape of an arm that puts the hand at a given place.
- `plan.js`: the search of the way of a hand or foot.
- `leg.js`: the shape of a leg that puts the foot at a given place.
- `record.js`: the copied state.

## All together
The page `../merged/` replaces two files of this page: `../merged/person.js` for the commands and `../merged/magic.js` for the magic. The body, the planner and the map are the same.

Commands:
- Holding a key shows the green mark. The mark starts behind the limb and goes forward along the look. Releasing the key sends the limb there.
- A hand on its way grabs when its palm touches something within 5 cm of its mark, or at the end of its way. A foot on its way to the ground grabs within 3 cm of its mark, or at the end of its way. It opens when it gets a new command. A foot opens also when all four corners of its sole are more than 5 cm away from where they grabbed.
- With the magic pelvis on, the mark of a foot moves over the ground, keeps the width between the feet, and is at most 90 cm from the other foot. For a place that he looks at from near, the limit is what the two legs can do: 84 cm in every direction, from the point one hip width beside the other foot. A mark within 15 cm of something goes onto it. The mark of a hand in the air goes down to the ground below it when the look meets the ground and the arm reaches it.
- A hand grabs a surface up to 5 cm away, when the palm is turned toward it by less than 53 degrees.
- While no foot carries him, the way of a hand waits up to 1 second while the wrist or the shoulder is more than 23 degrees behind: the hand turns in the air, then it goes down.
- When a ball joint can not turn straight to its favorite angle without leaving its limits, it turns through the middle of its range.
- The arm takes the shape with both hinges of the elbow at least 6 cm out of the ground.
- The palm is laid on the ground in the calculation: four corners of the palm, two finger tips and the thumb. The palm turns to fit these points and stops at the highest of them. The fingers bend to the ground that they will find.
- When the palm does not lie flat on the mark, 24 more places up to 9 cm around the mark are tried. The flattest and nearest place is taken.
- When no free way to the mark is found, the hand goes to the nearest free shape, from there to 12 cm over the mark with the palm already turned, and then down.
- The arm of a hand in grab follows the body softly. It does not push.
- With both feet in grab and the magic off, or on with the legs below 60% of their height, the mark of a hand goes up to 125 cm from the shoulder. When the mark is on a floor and more than 65 cm away, the magic starts, low if it was off: the shoulders go from where they are toward the mark by up to 60 cm, as far as the arm of the other holding hand is long. The pelvis follows at most 42 cm behind the shoulders. With the legs low, the pelvis goes one shin (33 cm) ahead of the feet, so the knees come down to the floor.
- The front of the foot holds alone when the hip is more than 22 to 32 cm ahead of the ankle: the heel goes up. A hand that ends its way within 15 cm of a surface goes to the nearest place on it, one time.
- A holding hand is four corners of the palm. At every step each corner finds the nearest surface, up to 6 cm away, and pulls toward it.
- A holding hand resists with a force that depends on the material and on the shape around the palm: more on a pole or an edge than on a flat wall. A stronger pull makes the hand slide, and the hold moves with it.
- A surface opens a hand only when no surface is within 6 cm of any corner. A rope opens a hand only when the hand slides past a free end.
- A holding arm is a straight arm. A bar from the hand to the shoulder grows to 97% of the full length of the arm, at most 50 cm per second. A bar from the hand to the pelvis keeps the angle that the line shoulder-hand has with the line shoulders-pelvis at the grab. Each bar pushes and pulls with at most twice the weight of the body. While a foot moves on a command, the bar to the pelvis has a quarter of that. The joints of the arm only follow.
- When no limb moves on a command and the magic holds him, the arm bars take the length that the arm has in the body calculated from the look. They go back to the straight arm when a limb moves, until 1 second after.
- When both hands hold, a third bar keeps the distance between the two hands.
- On a surface steeper than 17 degrees a hand slides sideways and up, and resists sliding down with its full force. On a rope it resists the same way when the rope goes down more than 17 degrees.
- While he stands on a foot and a limb moves, and for 1 second after, sliding sideways or up needs only 5% of the force. When he only looks around, the hands keep their place. Pulling toward the surface keeps its full force.
- While he stands on a foot, a holding hand turns when the wrist bends more than 40 degrees.
- With a hand on a wall or a pole, or on its way there, the pelvis goes to the distance from the surface that a straight arm gives to the shoulder, and at least 54 cm.
- When the target of a hand is more than 65 cm from the shoulder, the pelvis moves toward the target by the missing length, up to 25 cm. The mark of a hand goes up to 90 cm from the shoulder.
- A foot slides down on wet rock steeper than 5 degrees and on grass steeper than 38 degrees. The pull of the holding hands is subtracted from what makes it slide.
- The arm rules above do not hold while the magic of the shoulders is on.
- When the magic of a pair is on, a limb of that pair starts only when the other limb of the pair is not moving. The limb asked first goes first.
- A foot in grab keeps its place on the ground when he looks around.
- A standing foot waits while the other foot is in the air.
- With the magic pelvis on, a foot flies directly to its mark in an arc. When the foot does not arrive, the planner searches another way.
- While he stands, a foot with no command goes back to the ground under its hip after 1.5 seconds, or at once when the other foot gets a command. Until it lands it stays on its way down to the same place. It takes a new place only when the place under the hip moves more than 15 cm.
- The height of the pelvis and its place over the feet depend only on the places on the ground: the ankle of a foot is the one of a foot that lies flat on its place, also while the heel is up. When a foot is on its way, the pelvis comes down until that leg can reach its place with a flat foot.
- The whole sole of a foot in grab holds the ground. The heel goes free when the distance from the hip to that ankle is more than 97.5% of the leg, and it is completely free at 100%.
- With the magic pelvis on, the mark of a foot starts 56 cm behind the foot. When he walks back it starts further behind, 50 cm more for each m/s. When he walks ahead it starts nearer, up to 10 cm ahead of the foot.
- A foot goes exactly to the cross hair when that place is less than 90 cm from the pelvis. Further away it goes more and more to its own side, up to 11 cm at 1.5 m.
- On its way to such a place, the foot stays in the air until the hips are near enough for the leg to reach it, until it points within 14 degrees of its direction, and until the pelvis has turned enough for the hip to keep that direction. It waits at most half a second.
- The look decides only the place of a hand or foot. A hand on a surface takes the direction with the straightest wrist. A hand in the air has a straight wrist.
- The front of a step is where he looks, when that place is more than 1.9 m from the hip. For a place nearer than 1.25 m, the step keeps the front that he has. Between, the front is a mix.
- A foot placed near, behind the other foot, opens the hips: 11 degrees for each 10 cm that it is behind the other foot. The foot points that much more outward, and the front turns by the same angle to the side of that foot. So he turns by looking far, or by placing a foot behind the other one.
- A foot points 6 degrees outward from the front. A foot placed more to its own side points more outward: 7 degrees more for each 10 cm. For a near place, it points more outward also when he is low: 10 degrees more for each 10% of lowering. The most is 55 degrees. Where the ground is too small for the foot, it turns more, up to 69 degrees outward, or moves up to 20 cm.
- A foot can tilt half as much as the ground, so on a slope the front of the foot carries.

Magic, with one height for the legs and one for the arms:
- Pelvis on: a short press of both leg keys, less than 0.3 seconds, in a standable position. Standable: both feet are in grab, and the center of mass is over the feet or at most 25 cm outside them, measured flat on the ground.
- Pelvis off, and shoulders off: their height is at the bottom, or nothing is in grab. While the pelvis is on, the shoulders stay on also at the bottom. The next hand command starts them again at 75%.
- Both hand keys together change the height of the arms like both leg keys change the height of the legs. With a hand on a wall, the height of the arms is the distance of the body from the wall: from 40% of the arm at the bottom to the whole arm at 75% and more.
- While the magic holds pelvis and shoulders, and the hands hold, the pelvis leans along the line from the pelvis to the shoulders.
- With the pelvis off, while the abs work, the knee of a leg in grab keeps the angle that it had when the abs started. A foot that grabs starts from the angle of that moment. Shoulders on: both hand keys are pressed. Both on: a limb starts to move while he is belly down. With a hand on a wall only the pelvis.
- With feet in grab, the pelvis goes so that the centre of mass of the calculated body is over the middle of the feet in grab, and during a step it goes toward the mark of the moving foot. With hands in grab, the shoulders go over the hands.
- Belly down with no foot in grab, the pelvis is pushed up to 28 cm over the ground, until 1.5 seconds after the last command. The shoulders do the same when no hand is in grab.
- A long press of both keys of a pair lowers its height, to the bottom in 1.3 seconds. A short press of both goes back to the top.
- An open leg whose shin and foot touch no ground for 1.5 seconds after its command relaxes, also while the mouse moves. The abs can pull against it again from the shape that it has then.
- The force on the pelvis or on the shoulders is at most twice the weight.
- While he stands, the whole body is calculated from the direction of the look, at every step, and not from where the body is: the smallest turn of all the joints from the neck to the pelvis that gives that direction. A turn of the pelvis to the side costs 12 times a turn of one neck joint, a bend of the pelvis 20 times, a turn of a back joint 4 times. A joint at its limit stays there and the others do the rest.
- Each step starts from the posture calculated in the step before, and accepts only a posture nearer to the look. When the look is out of reach, the calculated posture stays at the nearest one that it finds.
- The part of the forward bend that comes from the height follows the height with a delay of 0.17 seconds.
- The mouse turns the look around the head's own up and side directions. The look is at most 120 degrees from the front, and never further than the joints can turn the head. When the pelvis leans forward by 30 degrees or more, the look goes down and back up to 166 degrees, so he sees his feet.
- While the mouse moves, the look is at most 34 degrees ahead of what the head really sees. In the half second after the mouse stops, this goes down to 3 degrees. The look moves toward the head by at most 30 degrees per second.
- When the hands hold stone steeper than about 20 degrees, the body and the feet on that stone turn to face the stone, and a foot holds the stone with its front part. On flat ground next to a wall the feet point outwards.
- While a hand holds stone that is not steeper than 58 degrees, the trunk bows enough to keep the shoulder within reach of that hand. The bow stops at 75 degrees. The pelvis stays closer to the hand than the trunk and the arm together are long, minus 10 cm. During a step the holding arms follow the planned posture and do not push themselves straight.
- The back bends forward by up to 6 degrees in each joint in two cases: when the trunk leans to reach a holding hand and he looks down, and when he looks past straight down. At a level look the first case is off, so that he can see up the slope.
- The side view turns with the pelvis, not with the look.
- The front is the front of the last step. When he stands still, each hand in grab turns the front half way toward the surface that it holds. With both hands on a wall, he turns to the wall as far as the feet allow.
- The head is level when he looks less than 30 degrees up or down. When he looks more than 60 degrees up or down, the head has the smallest turn from the front of the feet. Between the two angles it is a mix.
- One turn vector decides all the joints. Each joint takes its part of it, less and less near its limit.
- When the mouse is still and no limb moves, the look stays on one point of the world. The look goes back to that point with a delay of 0.13 seconds. The neck corrects for the movement of the body. While a limb moves, the look keeps the direction that the mouse gave it last, and returns to that direction when the head can follow.
- The pelvis turns until a foot in grab points 69 degrees outward or 29 degrees inward.
- While he stands, the back does not relax.
- When no foot is in grab but a foot is about to land, the magic waits, with no force. It goes on when the foot lands.

Relax, with the Space key: the magic stops, hands and feet let go, and he frees himself until he lies loose in a star, belly up or belly down.
The code is merged/untie.js. A limb is "out" when its direction and its bend are near those of the star.
He makes these movements, one after the other:
- open: all limbs go to the star, with 25% of the force.
- help: the free limbs go to the star, the spine waves and bends away from the worst limb, and the worst limb folds and leaves along its own length. 35% of the force.
- roll: the side of the worst limb goes up. The knee of that side bends, its foot pushes, the other arm goes over the head, the other leg is straight. When he is on his side, the worst limb goes out. 75% of the force.
- ball: all limbs fold in, then they open. 70% of the force.
An arm that is far behind goes forward over the face first, then out.
He goes to the next movement when nothing improves for 0.4 seconds. After the four movements he repeats them with the other side up and 50% more force, at most three rounds.
When all limbs are out and he lies still, he goes loose for one second. If he stays out, he is done. If not, he goes on with the next movement.
A limb that is not out is accepted when his own body does not push on it: a rock, a trunk or a wall stops it.
The mouse does nothing until he is done. A hand or foot key stops the movements at once.
