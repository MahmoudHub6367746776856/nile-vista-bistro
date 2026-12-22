import { asyncHandler } from '../utils/asyncHandler';
import { authService } from '../services/authService';
import { userService } from '../services/userService';
import type { LoginDTO, RegisterDTO } from '../validators/auth';

export const authController = {
  register: asyncHandler(async (req, res) => {
    const dto = req.body as RegisterDTO;
    const result = await authService.register(dto);
    res.status(201).json({
      success: true,
      message: 'Account created successfully',
      data: result,
    });
  }),

  login: asyncHandler(async (req, res) => {
    const dto = req.body as LoginDTO;
    const result = await authService.login(dto);
    res.status(200).json({
      success: true,
      message: 'Login successful',
      data: result,
    });
  }),

  me: asyncHandler(async (req, res) => {
    const user = await userService.getProfileById(req.user!.id);
    res.status(200).json({
      success: true,
      data: { user },
    });
  }),
};