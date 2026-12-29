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

## Frozen lower legs

`Belly up, lower legs frozen` nails both lower legs to the world: shin, ankle, foot and toes.
The shins stay vertical. They can only turn around the vertical line through the ankle, braked by the friction of the sole.
All the other joints start loose, so the body hangs from the knees.
