export default function idrefTokens(value) {
  return value?.match(/[^\t\n\f\r ]+/g);
}
