/** Mesajı doğrudan kullanıcıya gösterilebilen hata. */
export class AppError extends Error { constructor(message: string, public status = 400) { super(message); } }
