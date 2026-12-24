export function dueStatus(daysLeft) {
  if (daysLeft < 0) return 'просрочена';
  if (daysLeft === 0) return 'сегодня';
  if (daysLeft <= 3) return 'скоро';
  return 'есть время';
}

export function countWhere(issues, test) {
  let count = 0;
  for (const issue of issues) if (test(issue)) count += 1;
  return count;
}

export function pageNumbers(total, size = 10) {
  const pages = [];
  for (let page = 0; page * size < total; page += 1) pages.push(page);
  return pages;
}

export function joinTitles(separator, ...titles) {
  let result = '';
  for (const title of titles) {
    if (title === '') continue;
    result += result === '' ? title : separator + title;
  }
  return result;
}

export function firstFree(used) {
  let number = 1;
  while (used.includes(number)) number += 1;
  return number;
}
