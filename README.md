# RA-LANG

RA-LANG is a small programming language I’m building to learn how compilers work.

It has basic commands like `spawn` for variables and `shout` to print a value. It also checks for unsupported or blocked code and shows the steps from source code to generated code.

## Try it

Run the example with Node.js:

```sh
node complier.js
```

You can also use the compiler functions in another JavaScript file:

```js
const { securityCheck, visualizeFlow } = require("./complier");

console.log(securityCheck("spawn x = 10\nshout x"));
console.log(visualizeFlow("spawn x = 10\nshout x"));
```
