import Role from "../models/role.model.js";
import User from "../models/user.model.js";
/**
 * Fetch all roles
 */
export const getRoles = async (req, res) => {
  try {
    const currentUserRole = req.user.role.name;

    // roles to exclude based on current user role
    let excludedRoles = [];

    if (currentUserRole === "super-admin") {
      excludedRoles = ["super-admin"];
    }

    if (currentUserRole === "admin") {
      excludedRoles = ["super-admin", "admin"];
    }

    const roles = await Role.find({
      name: { $nin: excludedRoles },
    }).sort({ weight: 1 });

    res.status(200).json({
      success: true,
      data: roles,
    });
  } catch (error) {
    console.error("Get roles error:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};


/**
 * Create a new role
 */
export const createRole = async (req, res) => {
  try {
    const { name, description } = req.body;

    if (!name) {
      return res.status(400).json({ success: false, message: "Role name is required" });
    }

    // Check if role already exists
    const existingRole = await Role.findOne({ name });
    if (existingRole) {
      return res.status(400).json({ success: false, message: "Role already exists" });
    }

    const newRole = await Role.create({ name, description });
    res.status(201).json({ success: true, data: newRole });
  } catch (error) {
    console.error("Create role error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

/**
 * Update a role
 */
export const updateRole = async (req, res) => {
  try {
    const roleId = req.params.id;
    const { name, description } = req.body;

    const role = await Role.findById(roleId);
    if (!role) {
      return res.status(404).json({ success: false, message: "Role not found" });
    }

    // Check for name uniqueness
    if (name && name !== role.name) {
      const existingRole = await Role.findOne({ name });
      if (existingRole) {
        return res.status(400).json({ success: false, message: "Role name already in use" });
      }
      role.name = name;
    }

    if (description !== undefined) role.description = description;

    await role.save();
    res.status(200).json({ success: true, data: role });
  } catch (error) {
    console.error("Update role error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

/**
 * Delete a role
 */
export const deleteRole = async (req, res) => {
  try {
    const roleId = req.params.id;
    const role = await Role.findById(roleId);

    if (!role) {
      return res.status(404).json({ success: false, message: "Role not found" });
    }

    await role.deleteOne();
    res.status(200).json({ success: true, message: "Role deleted successfully" });
  } catch (error) {
    console.error("Delete role error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

/**
 * Toggle user role activation status
 * @access Protected (Admin)
 */
export const toggleRoleStatus = async (req, res) => {
  try {
    const { roleId } = req.params;
    const currentUser = req.user;
    const { forceDeactivate = false } = req.body;

    const role = await Role.findById(roleId);
    if (!role) {
      return res.status(404).json({
        success: false,
        message: "Role not found",
      });
    }

    if (!["super-admin", "admin"].includes(currentUser.role.name)) {
      return res
        .status(403)
        .json({ message: "Not authorized to update user role status." });
    }

    // ❌ Protect system role
    if (role.name === "super-admin") {
      return res.status(403).json({
        success: false,
        message: "Super-admin role cannot be deactivated",
      });
    }

    // 🔍 Check if users exist with this role
    const users = await User.find({ role: role._id });
    const userExist = users.length > 0;

    // 🛑 Users exist & no force flag
    if (userExist && !forceDeactivate && role.isActive) {
      return res.status(409).json({
        success: false,
        userExist: true,
        message:
          "Users exist with this role. Use forceDeactivate to proceed.",
      });
    }

    // -----------------------------
    //  Force deactivate flow
    // -----------------------------
    if (userExist && forceDeactivate && role.isActive) {
      // Deactivate users
      for (const user of users) {
        user.status = user.status === 1 ? 0 : 1;
        await user.save();
      }
    }

    // Toggle role status
    role.isActive = !role.isActive;
    await role.save();

    res.status(200).json({
      success: true,
      message: `Role ${
        role.isActive ? "activated" : "deactivated"
      } successfully`,
      userExist,
      forceDeactivate,
      data: {
        roleId: role._id,
        roleName: role.name,
        isActive: role.isActive,
      },
    });
  } catch (error) {
    console.error("Toggle role status error:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};
