import { Router } from "express";
import { authMiddleware } from "../middleware/auth";
import {
  register,
  login,
  getUsers,
  updateUser,
  deleteUser,
} from "../controllers/userController";

const router = Router();

router.post("/register", register);
router.post("/login", login);
router.get("/get-users", authMiddleware, getUsers);
router.put("/update-user", authMiddleware, updateUser);
router.delete("/delete-user", authMiddleware, deleteUser);

export default router;
