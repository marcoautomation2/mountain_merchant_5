# Looking around

The body of the bones page, belly up, in the world with the obstacles.
The mouse bends the spine and the neck.
The head carries the camera.

## Bars

Every bar has a favorite angle and a strength.
The strength is the same at any distance from the favorite angle.
It fades only in the last 4 mm of the length of the bar, so the bar stops without overshooting.

A bar does one of three things:
- keep the favorite angle;
- change the favorite angle over time;
- relax: the strength fades and the favorite angle follows the real angle.

The mouse changes the favorite angles of the spine.
The spine relaxes when the mouse is still for half a second.
Arms and legs are always relaxed.

The favorite angle never gets far from the real angle: when the ground stops the spine, the rest of the mouse movement is lost.

## Files

- `body.js`: the bars and the movement from touch to touch.
- `person.js`: from the mouse to the favorite angles of the spine.
- `bars.js`, `tree.js`: the bones and the shortest and longest length of each bar.
- `record.js`: the copied state.
