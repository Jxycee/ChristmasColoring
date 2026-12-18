import type { ProjectCard, SavedProject } from '../types';

export function projectCard(project: SavedProject): ProjectCard {
  const { paintLayerDataUrl, customLineArtDataUrl, fxLayerJson, ...card } = project;
  return card;
}

// Keep the derived cover and the authoritative project in one transaction.
export function projectWriter(tx: IDBTransaction) {
  const projects = tx.objectStore('projects');
  const cards = tx.objectStore('cards');
  return {
    add(project: SavedProject) {
      projects.add(project);
      cards.put(projectCard(project));
    },
    put(project: SavedProject) {
      projects.put(project);
      cards.put(projectCard(project));
    },
    delete(id: string) {
      projects.delete(id);
      cards.delete(id);
    },
  };
}
