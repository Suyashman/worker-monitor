class AppError(Exception):
    code = "app_error"
    status_code = 400

    def __init__(self, message: str, details: dict | None = None):
        self.message = message
        self.details = details or {}
        super().__init__(message)


class WorkerNotFoundError(AppError):
    code = "worker_not_found"
    status_code = 404


class NoFaceDetectedError(AppError):
    code = "no_face_detected"
    status_code = 400


class PathTraversalError(AppError):
    code = "path_traversal"
    status_code = 400
