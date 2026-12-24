export const slug = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/[^\w ]/g, '')
    .trim()
    .replace(/ +/g, '-')
    .toLowerCase()
