import { FC } from "react";
import { Pagination as BootstrapPagination } from "react-bootstrap";

interface Props {
  page: number; // текущая страница, с 1
  pages: number; // всего страниц
  onChange: (page: number) => void;
}

// Пагинация плитки (React-Bootstrap). Страниц может быть тысячи (200 000 маршрутизаторов
// по 12 на странице), поэтому показываются первая, последняя и по две соседние с текущей.
export const Pagination: FC<Props> = ({ page, pages, onChange }) => {
  if (pages <= 1) return null;

  const numbers: (number | "gap")[] = [];
  for (let n = 1; n <= pages; n++) {
    if (n === 1 || n === pages || Math.abs(n - page) <= 2) {
      numbers.push(n);
    } else if (numbers[numbers.length - 1] !== "gap") {
      numbers.push("gap");
    }
    // большие диапазоны пропускаем сразу, без перебора тысяч номеров
    if (n > 1 && n < page - 2) n = page - 3;
    if (n > page + 2 && n < pages - 1) n = pages - 1;
  }

  return (
    <BootstrapPagination className="router-pagination">
      <BootstrapPagination.First disabled={page === 1} onClick={() => onChange(1)} />
      <BootstrapPagination.Prev disabled={page === 1} onClick={() => onChange(page - 1)} />
      {numbers.map((n, i) =>
        n === "gap" ? (
          <BootstrapPagination.Ellipsis key={`gap${i}`} disabled />
        ) : (
          <BootstrapPagination.Item key={n} active={n === page} onClick={() => onChange(n)}>
            {n}
          </BootstrapPagination.Item>
        ),
      )}
      <BootstrapPagination.Next disabled={page === pages} onClick={() => onChange(page + 1)} />
      <BootstrapPagination.Last disabled={page === pages} onClick={() => onChange(pages)} />
    </BootstrapPagination>
  );
};
