const loginForm = document.getElementById("login-form");
const loginButton = document.getElementById("login-button");
const loginMessage = document.getElementById("login-message");

function hienThiThongBao(noiDung, loai = "") {
    loginMessage.textContent = noiDung;
    loginMessage.className = `message ${loai}`.trim();
}

async function chuyenTrangTheoVaiTro(userId) {
    const { data: hoSo, error } = await window.supabaseClient
        .from("ho_so_nguoi_dung")
        .select("vai_tro, dang_hoat_dong")
        .eq("id", userId)
        .single();

    if (error || !hoSo?.dang_hoat_dong) {
        throw new Error("TÃ i khoáº£n chÆ°a Ä‘Æ°á»£c cáº¥p quyá»n sá»­ dá»¥ng.");
    }

    if (!["chu", "tho"].includes(hoSo.vai_tro)) {
        throw new Error("TÃ i khoáº£n chÆ°a cÃ³ vai trÃ² há»£p lá»‡.");
    }

    window.location.replace(hoSo.vai_tro === "chu" ? "admin.html" : "tho.html");
}

async function kiemTraPhienDangNhap() {
    const { data, error } =
        await window.supabaseClient.auth.getSession();

    if (error) {
        console.error("Lá»—i kiá»ƒm tra phiÃªn Ä‘Äƒng nháº­p:", error);
        return;
    }

    if (data.session) {
        await chuyenTrangTheoVaiTro(data.session.user.id);
    }
}

loginForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const email = document
        .getElementById("email")
        .value
        .trim();

    const password =
        document.getElementById("password").value;

    if (!email || !password) {
        hienThiThongBao(
            "Vui lÃ²ng nháº­p Ä‘áº§y Ä‘á»§ email vÃ  máº­t kháº©u.",
            "error"
        );
        return;
    }

    loginButton.disabled = true;
    loginButton.textContent = "ÄANG ÄÄ‚NG NHáº¬P...";
    hienThiThongBao("");

    try {
        const { data, error } =
            await window.supabaseClient.auth.signInWithPassword({
                email,
                password
            });

        if (error) {
            throw error;
        }

        if (!data.session) {
            throw new Error("KhÃ´ng nháº­n Ä‘Æ°á»£c phiÃªn Ä‘Äƒng nháº­p.");
        }

        hienThiThongBao(
            "ÄÄƒng nháº­p thÃ nh cÃ´ng.",
            "success"
        );

        await chuyenTrangTheoVaiTro(data.session.user.id);
    } catch (error) {
        console.error("Lá»—i Ä‘Äƒng nháº­p:", error);

        hienThiThongBao(
            "Email hoáº·c máº­t kháº©u khÃ´ng chÃ­nh xÃ¡c.",
            "error"
        );
    } finally {
        loginButton.disabled = false;
        loginButton.textContent = "ÄÄ‚NG NHáº¬P";
    }
});

kiemTraPhienDangNhap();