export function createCounter(start = 1) {
  let next = start;
  return () => {
    const current = next;
    next += 1;
    return current;
  };
}

export function memoize(compute) {
  const answers = new Map();
  return argument => {
    if (!answers.has(argument)) answers.set(argument, compute(argument));
    return answers.get(argument);
  };
}

export function debounce(action, ms) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => action(...args), ms);
  };
}
