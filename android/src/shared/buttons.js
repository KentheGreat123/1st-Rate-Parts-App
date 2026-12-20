function button(root, title, action) {
  const b = document.createElement("button");
  b.textContent = title;
  b.onclick = action;
  root.append(b);
  return b;
}
