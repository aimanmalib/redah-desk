import React from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../../../components/ui/table";
import type { packDocument } from "../../../../src/desk/pack";
import styles from "./pack.module.css";

type Document = ReturnType<typeof packDocument>;

function EvidenceTable({ section }: { section: Document["sections"][number] }) {
  if (!section.rows.length) return <p>{section.empty}</p>;
  return (
    <Table aria-label={section.title}>
      <TableHeader>
        <TableRow>
          {section.columns.map((column) => (
            <TableHead key={column} scope="col">
              {column}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {section.rows.map((row, index) => (
          <TableRow key={index}>
            {row.map((cell, column) => (
              <TableCell key={column}>{cell}</TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export function PackDocument({ document }: { document: Document }) {
  return (
    <article className={styles.document} lang={document.locale}>
      <h1>{document.title}</h1>
      <dl>
        {[document.seller, document.period].map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {document.sections.map((section) => (
        <section key={section.title}>
          <h2>{section.title}</h2>
          <EvidenceTable section={section} />
        </section>
      ))}
      <footer>{document.generated}</footer>
    </article>
  );
}
