const client = window.supabaseClient;
const $ = (selector) => document.querySelector(selector);
const money = (value) => new Intl.NumberFormat("vi-VN", {
    style: "currency", currency: "VND", maximumFractionDigits: 0
}).format(Number(value) || 0);
const escapeHtml = (value) => String(value ?? "")
    .replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#039;");

function todayRange() {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    return { start: start.toISOString(), end: end.toISOString() };
}

async function requireOwner() {
    const { data: sessionData } = await client.auth.getSession();
    if (!sessionData.session) {
        location.replace("index.html");
        return false;
    }
    const { data: profile } = await client.from("ho_so_nguoi_dung")
        .select("ho_ten, vai_tro, dang_hoat_dong")
        .eq("id", sessionData.session.user.id).single();
    if (!profile?.dang_hoat_dong || profile.vai_tro !== "chu") {
        alert("Phần Quản lý chỉ dành cho Ba.");
        location.replace("tho.html");
        return false;
    }
    $("#welcome-text").textContent = `Xin chào, ${profile.ho_ten}`;
    return true;
}

async function loadDashboard() {
    const { start, end } = todayRange();
    const [orders, costs, incomes, shifts, closings] = await Promise.all([
        client.from("don_hang").select("tong_tien").eq("trang_thai", "hoan_thanh").gte("created_at", start).lt("created_at", end),
        client.from("chi_phi").select("id, loai_chi_phi, so_tien, ghi_chu, ngay_gio").gte("ngay_gio", start).lt("ngay_gio", end).order("ngay_gio", { ascending: false }),
        client.from("khoan_thu_khac").select("id, so_tien, ghi_chu, ngay_gio").gte("ngay_gio", start).lt("ngay_gio", end).order("ngay_gio", { ascending: false }),
        client.from("ca_lam_viec").select("id, bat_dau, ket_thuc, trang_thai, ho_so_nguoi_dung!ca_lam_viec_nhan_vien_id_fkey(ho_ten)").gte("bat_dau", start).lt("bat_dau", end).order("bat_dau", { ascending: false }),
        client.from("chot_ngay").select("ngay, dong_luc, tong_doanh_thu, tong_thu_khac, tong_chi_phi, tien_chot, so_don").order("ngay", { ascending: false }).limit(14)
    ]);

    const failed = [orders, costs, incomes, shifts, closings].find((result) => result.error);
    if (failed) throw failed.error;
    const revenue = (orders.data ?? []).reduce((sum, item) => sum + Number(item.tong_tien), 0);
    const expenseTotal = (costs.data ?? []).reduce((sum, item) => sum + Number(item.so_tien), 0);
    const incomeTotal = (incomes.data ?? []).reduce((sum, item) => sum + Number(item.so_tien), 0);
    $("#revenue").textContent = money(revenue);
    $("#expenses").textContent = money(expenseTotal);
    $("#other-income").textContent = money(incomeTotal);
    $("#net-total").textContent = money(revenue + incomeTotal - expenseTotal);

    const labels = { nhap_nhot: "Nhập nhớt", luong: "Lương", mat_bang: "Mặt bằng", dien_nuoc: "Điện nước", khac: "Khác" };
    $("#expense-list").innerHTML = (costs.data ?? []).map((item) => `<div class="record-row"><span><strong>${labels[item.loai_chi_phi]}</strong><small>${escapeHtml(item.ghi_chu || "Không ghi chú")}</small></span><b class="expense-text">-${money(item.so_tien)}</b></div>`).join("") || "<p class='muted-text'>Chưa có khoản chi hôm nay.</p>";
    $("#income-list").innerHTML = (incomes.data ?? []).map((item) => `<div class="record-row"><span><strong>${escapeHtml(item.ghi_chu)}</strong><small>${new Date(item.ngay_gio).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}</small></span><b class="income-text">+${money(item.so_tien)}</b></div>`).join("") || "<p class='muted-text'>Chưa có khoản thu khác hôm nay.</p>";
    $("#attendance-body").innerHTML = (shifts.data ?? []).map((item) => `<tr><td>${escapeHtml(item.ho_so_nguoi_dung?.ho_ten || "Nhân viên")}</td><td>${new Date(item.bat_dau).toLocaleString("vi-VN")}</td><td>${item.ket_thuc ? new Date(item.ket_thuc).toLocaleString("vi-VN") : "—"}</td><td><span class="status-pill ${item.ket_thuc ? "closed" : "open"}">${item.ket_thuc ? "Đã về" : "Đang làm"}</span></td></tr>`).join("") || "<tr><td colspan='4'>Hôm nay chưa có ca làm việc.</td></tr>";
    $("#closing-list").innerHTML = (closings.data ?? []).map((item) => `<div class="record-row closing-row"><span><strong>${new Date(`${item.ngay}T00:00:00`).toLocaleDateString("vi-VN")}</strong><small>${item.so_don} đơn · Thu ${money(Number(item.tong_doanh_thu) + Number(item.tong_thu_khac))} · Chi ${money(item.tong_chi_phi)}</small></span><b>${money(item.tien_chot)}</b></div>`).join("") || "<p class='muted-text'>Chưa có ngày nào được chốt.</p>";
}

$("#expense-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const { error } = await client.from("chi_phi").insert({
        loai_chi_phi: $("#expense-type").value,
        so_tien: Number($("#expense-amount").value),
        ghi_chu: $("#expense-note").value.trim() || null
    });
    if (error) return alert(error.message);
    event.currentTarget.reset();
    await loadDashboard();
});

$("#income-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const { error } = await client.from("khoan_thu_khac").insert({
        so_tien: Number($("#income-amount").value),
        ghi_chu: $("#income-note").value.trim()
    });
    if (error) return alert(error.message);
    event.currentTarget.reset();
    await loadDashboard();
});

$("#logout-button").addEventListener("click", async () => {
    await client.auth.signOut();
    location.replace("index.html");
});

(async function start() {
    try {
        if (!await requireOwner()) return;
        await loadDashboard();
        client.channel("admin-live").on("postgres_changes", {
            event: "*", schema: "public", table: "don_hang"
        }, loadDashboard).on("postgres_changes", {
            event: "*", schema: "public", table: "ca_lam_viec"
        }, loadDashboard).subscribe();
    } catch (error) {
        console.error(error);
        alert(`Không tải được phần Quản lý: ${error.message}`);
    }
})();