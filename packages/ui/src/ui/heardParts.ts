/**
 * Works like selecting files: a click picks only the clicked part,
 * and a click with cmd or ctrl flips just that part.
 * Never leaves silence, everything is heard again instead.
 */
export const heardAfterClick = <Part>(
  all: readonly Part[],
  heard: readonly Part[],
  clicked: Part,
  isFlipping: boolean
): readonly Part[] => {
  const others = heard.filter((part) => part !== clicked)
  const wasHeard = others.length < heard.length

  if (isFlipping) {
    if (!wasHeard) return [...heard, clicked]
    return others.length > 0 ? others : all
  }
  const wasOnlyOneHeard = wasHeard && others.length === 0
  return wasOnlyOneHeard ? all : [clicked]
}
