let activeLocks = 0
let previousOverflow = ""

export function lockBodyScroll() {
  const { style } = document.body
  if (activeLocks === 0) {
    previousOverflow = style.overflow
    style.overflow = "hidden"
  }
  activeLocks += 1

  return () => {
    activeLocks -= 1
    if (activeLocks === 0) style.overflow = previousOverflow
  }
}
