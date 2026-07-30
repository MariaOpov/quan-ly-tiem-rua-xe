const loginForm = document.getElementById("login-form");
const loginButton = document.getElementById("login-button");
const loginMessage = document.getElementById("login-message");

function hienThiThongBao(noiDung, loai = "") {
    loginMessage.textContent = noiDung;
    loginMessage.className = `message ${loai}`.trim();
}

async function kiemTraPhienDangNhap() {
    const { data, error } =
        await window.supabaseClient.auth.getSession();

    if (error) {
        console.error("Lỗi kiểm tra phiên đăng nhập:", error);
        return;
    }

    if (data.session) {
        window.location.replace("app.html");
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
            "Vui lòng nhập đầy đủ email và mật khẩu.",
            "error"
        );
        return;
    }

    loginButton.disabled = true;
    loginButton.textContent = "ĐANG ĐĂNG NHẬP...";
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
            throw new Error("Không nhận được phiên đăng nhập.");
        }

        hienThiThongBao(
            "Đăng nhập thành công.",
            "success"
        );

        window.location.replace("app.html");
    } catch (error) {
        console.error("Lỗi đăng nhập:", error);

        hienThiThongBao(
            "Email hoặc mật khẩu không chính xác.",
            "error"
        );
    } finally {
        loginButton.disabled = false;
        loginButton.textContent = "ĐĂNG NHẬP";
    }
});

kiemTraPhienDangNhap();