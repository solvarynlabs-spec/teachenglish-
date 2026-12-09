/**
 * Photos réelles des cours (Wikimedia Commons, licences libres) servies depuis static/img/cours/.
 * La mention de l'auteur et de la licence est obligatoire pour les licences CC BY : elle est affichée sur la carte.
 * Détail des sources : static/img/credits.json.
 */
export type CoverPhoto = { src: string; credit: string };

export const COVER_PHOTOS: Record<string, CoverPhoto> = {
  "lecturing-in-english": { src: "/static/img/cours/lecturing-in-english.jpg", credit: "Melisalee · CC BY-SA 4.0" },
  "classroom-interaction": { src: "/static/img/cours/classroom-interaction.jpg", credit: "KSULib · CC BY 2.0" },
  "research-and-publications": { src: "/static/img/cours/research-and-publications.jpg", credit: "NOAA · domaine public" },
  "academic-writing": { src: "/static/img/cours/academic-writing.jpg", credit: "Alison wood · CC BY 3.0" },
  "medical-english": { src: "/static/img/cours/medical-english.jpg", credit: "COD Newsroom · CC BY 4.0" },
  "engineering-computing-english": { src: "/static/img/cours/engineering-computing-english.jpg", credit: "UC Davis · CC BY 2.0" },
  "teaching-science": { src: "/static/img/cours/teaching-science.jpg", credit: "Aidar Turlanov · CC BY 4.0" },
  "economics-social-sciences": { src: "/static/img/cours/economics-social-sciences.jpg", credit: "Gary Todd · CC0" },
};
