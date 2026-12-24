import {
  randomBytes,
  scryptSync,
  timingSafeEqual,
  createHash,
} from "node:crypto";
export const digest = (s) => createHash("sha256").update(s).digest("hex");
export function hashPassword(password, salt = randomBytes(16).toString("hex")) {
  return salt + ":" + scryptSync(password, salt, 32).toString("hex");
}
const dummy = hashPassword(randomBytes(12).toString("hex"));
// Always performs one scrypt run, so unknown logins take as long as known ones.
export function checkPassword(password, stored) {
  const [salt, hash] = (stored || dummy).split(":");
  const ok = timingSafeEqual(
    scryptSync(String(password), salt, 32),
    Buffer.from(hash, "hex"),
  );
  return ok && !!stored;
}
const alphabet = "abcdefghjkmnpqrstuvwxyzACDEFGHJKLMNPQRSTUVWXYZ2345679";
export function temporaryPassword(length = 14) {
  let out = "";
  while (out.length < length)
    for (const b of randomBytes(length * 2))
      if (b < 212 && out.length < length) out += alphabet[b % 53];
  return out;
}
export function passwordProblem(password, login) {
  if (
    typeof password !== "string" ||
    password.length < 8 ||
    password.length > 100
  )
    return "Parol kamida 8 belgidan iborat bo‘lsin";
  if (!/\p{L}/u.test(password) || !/\d/.test(password))
    return "Parolda kamida bitta harf va bitta raqam bo‘lsin";
  if (password.toLowerCase().includes(String(login).toLowerCase()))
    return "Parolda login yoki telefon raqami bo‘lmasin";
  return "";
}
