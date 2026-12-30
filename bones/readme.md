# Only the bones

The body of the folder `body`, alone on a simple ground.

See: https://marcoautomation2.github.io/mountain_merchant_5/bones/

The page draws exactly the tubes of the body.

## Position as text

`P` or the button copies the position: one line with the place of the hips, then the rotation of each joint in radians.
The same text pasted in the box shows that position again, with the time stopped and all the bars holding.
A position with a joint that no bar lengths allow is refused, and the page names the joints.

## Holding

A bar that holds keeps its length. When all the bars hold, the body is one solid piece.
`Make all loose` leaves only the body of the folder `body`.

To change the shape of a joint, the wanted rotation gives the length of each bar. The bars change together, at most 1.5 radians per second, each with at most 6000 newtons.
When something stops a bar, the bar waits.

## Feet

`Left foot` (`A`) and `Right foot` (`D`) make that foot hold the floor, with `body/nail.js`, the same code of the controls.
First the foot goes to the nearest floor, until the lower leg touches. Then, in 2 seconds, the sole becomes flat on the floor. The lower leg stays free.
A soft force pushes the knee up when it is less than 32 cm above the sole. 5 cm lower, it is the weight of the whole body.
All the bars that hold become loose. The same button frees the foot.

## Nailed feet

`Belly up, feet nailed` starts with both feet holding the floor and the knees folded.
All the other joints start loose, so the knees sink until the soft force holds them.
