(async function () {
    const client = window.supabaseClient;

    const { data: sessionData } =
        await client.auth.getSession();

    if (!sessionData.session) {
        window.location.replace("index.html");
        return;
    }

    const { data: profile } = await client
        .from("ho_so_nguoi_dung")
        .select("vai_tro, dang_hoat_dong")
        .eq("id", sessionData.session.user.id)
        .single();

    if (
        !profile?.dang_hoat_dong ||
        !["chu", "tho"].includes(profile.vai_tro)
    ) {
        await client.auth.signOut();
        window.location.replace("index.html");
        return;
    }

    window.location.replace(
        profile.vai_tro === "chu"
            ? "admin.html"
            : "tho.html"
    );
})();