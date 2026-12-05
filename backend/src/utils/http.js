export function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

export function badRequest(message) {
  const err = new Error(message);
  err.status = 400;
  return err;
}

export function notFound(message = 'No encontrado') {
  const err = new Error(message);
  err.status = 404;
  return err;
}

export function unauthorized(message = 'Debes iniciar sesión.') {
  const err = new Error(message);
  err.status = 401;
  return err;
}

export function forbidden(message = 'No tienes permiso para esta acción.') {
  const err = new Error(message);
  err.status = 403;
  return err;
}

export function tooManyRequests(message = 'Demasiados intentos. Intenta de nuevo más tarde.') {
  const err = new Error(message);
  err.status = 429;
  return err;
}
