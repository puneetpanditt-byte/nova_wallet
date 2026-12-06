
export async function getMeController(req, res) {

    try {

        return res.status(200).json({
            success: true,
            message: "User profile fetched successfully",

            data: {
                user: {
                    id: req.user.id,
                    name: req.user.name,
                    email: req.user.email
                }
            }
        });

    } catch (error) {

        console.error("Profile Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch user profile"
        });

    }

}
