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
First the foot goes to the nearest floor, until the lower leg touches. Then, in 2 seconds, the shin goes to its place: vertical with a straight leg, and up to 47.5 degrees forward with a fully folded knee.
All the bars that hold become loose. The same button frees the foot.

## Frozen lower legs

`Belly up, lower legs frozen` nails both lower legs to the world: shin, ankle, foot and toes.
The shins lean forward with the fold of the knee: vertical with a straight leg, 47.5 degrees with a fully folded knee. They can turn around the vertical line through the ankle, braked by the friction of the sole, and lean a little sideways against a strong magical force. The foot stays above the ground while it turns.
All the other joints start loose, so the body hangs from the knees.
