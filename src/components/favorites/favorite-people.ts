type Person = { id: string; name: string };

export function compactPersonNames(people: readonly Person[]) {
  const groups = new Map<string, { id: string; first: string; rest: string }[]>();
  for (const { id, name } of people) {
    const [first = "", ...rest] = name.trim().split(/\s+/u);
    const key = first.toLocaleLowerCase("pt-BR");
    const group = groups.get(key) ?? [];
    group.push({ id, first, rest: rest.join(" ") });
    groups.set(key, group);
  }

  const names = new Map<string, { first: string; suffix: string }>();
  for (const group of groups.values()) {
    const ordered = group.toSorted((a, b) => a.id.localeCompare(b.id));
    const used = new Set<string>();
    for (const [index, person] of ordered.entries()) {
      const rest = Array.from(person.rest);
      let suffix = "";
      if (group.length > 1) {
        for (let length = 1; length <= Math.min(5, rest.length); length++) {
          const prefix = rest.slice(0, length).join("").trimEnd();
          const matches = group.some(other => other.id !== person.id && other.rest.toLocaleLowerCase("pt-BR").startsWith(prefix.toLocaleLowerCase("pt-BR")));
          if (!matches) {
            suffix = prefix + (prefix === person.rest ? "" : ".");
            break;
          }
        }
        const lastWord = person.rest.split(" ").at(-1);
        if (!suffix && lastWord && Array.from(lastWord).length <= 5
          && group.every(other => other.id === person.id || other.rest.split(" ").at(-1)?.toLocaleLowerCase("pt-BR") !== lastWord.toLocaleLowerCase("pt-BR"))) {
          suffix = lastWord;
        }
        if (!suffix || suffix.startsWith("·") || used.has(suffix.toLocaleLowerCase("pt-BR"))) suffix = `·${index + 1}`;
        used.add(suffix.toLocaleLowerCase("pt-BR"));
      }
      names.set(person.id, { first: person.first, suffix });
    }
  }
  return names;
}

const avatarTones = ["green", "purple", "blue", "warm"] as const;

export function favoriteAvatarTone(id: string) {
  let hash = 0;
  for (const char of id) hash = (Math.imul(31, hash) + char.codePointAt(0)!) | 0;
  return avatarTones[(hash >>> 0) % avatarTones.length];
}
