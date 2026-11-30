export function notFoundHandler(req, res, next) {
  res.status(404).json({
    status: 'fail',
    message: `Cannot ${req.method} ${req.originalUrl} - Route not found`,
  });
}

export default notFoundHandler;
