# PVP-Game
rock-paper-scissors with a twist

multi-players game
Everyone starts with 3 lives
Players first choose their initial element: rock, paper, or scissors
Players can move with WASD keys. And have the following additional actions:
- Attack (cooldown: 2s): Attack the direction they are facing. It can hit another player or a box. Boxes will be destroyed when hit, along with their content. If a player is hit:
  - if the hit player's element beats the attacking player's element, nothing happens. Else, the hit player loses a life.
- Dash (cooldown 1.5s): Players can dash a distance. 
The arena consists of boxes that can be destroyed or dashed through. 
Dashing into a box will have the following outcomes: 
- if the box is empty, if the box contains a life and player has 5 lives, or if the box contains the element of the player, nothing happens.
- if the box contains a life and the player does not have 5 lives, the box will become empty and the player gets an extra life.
- if the box contains a different element from the player, the player gets the box's content and the box receives the player's initial element pre-dash.

If two players with different elements touch, the losing element will lose a life.
If two players choose the same, they can damage each other only by attacks.


