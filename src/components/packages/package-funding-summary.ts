export function summarizeFreightFunding(sources: readonly {
  personId: string;
  nativeMinor: number;
  kind: string;
}[]) {
  const principal = sources.filter(source => source.kind !== "topup_fee");
  const byPerson = new Map<string, number>();
  for (const source of principal) {
    byPerson.set(source.personId, (byPerson.get(source.personId) ?? 0) + source.nativeMinor);
  }
  const people = Array.from(byPerson, ([personId, nativeMinor]) => ({ personId, nativeMinor }))
    .filter(person => person.nativeMinor !== 0)
    .sort((a, b) => b.nativeMinor - a.nativeMinor || a.personId.localeCompare(b.personId));
  const total = people.reduce((sum, row) => sum + row.nativeMinor, 0);
  return {
    people,
    distributionTotal: principal.every(source => Number.isSafeInteger(source.nativeMinor) && source.nativeMinor >= 0)
      && Number.isSafeInteger(total) ? total : 0,
  };
}
