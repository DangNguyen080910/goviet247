import { useState } from "react";
import { TableCell, TableSortLabel } from "@mui/material";

export function useTripSort(initial = { column: "", direction: "asc" }) {
  const [sort, setSort] = useState(initial);
  function toggle(column) {
    setSort(previous => ({
      column,
      direction: previous.column === column && previous.direction === "asc" ? "desc" : "asc",
    }));
  }
  return { sort, toggle, setSort };
}

export default function TripSortHeader({ column, controls, children, ...props }) {
  const active = controls.sort.column === column;
  const direction = active ? controls.sort.direction : "asc";
  return (
    <TableCell {...props} scope="col" sortDirection={active ? direction : false}>
      <TableSortLabel active={active} direction={direction} onClick={() => controls.toggle(column)}>
        {children}
      </TableSortLabel>
    </TableCell>
  );
}
