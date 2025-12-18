<?php
$conn = new mysqli("localhost", "root", "", "monitoring_air");

if ($conn->connect_error) {
    http_response_code(500);
    echo "Koneksi gagal";
    exit();
}

if ($_SERVER["REQUEST_METHOD"] === "POST") {
    $action = $_POST["action"] ?? "";
    $id = intval($_POST["id"] ?? 0);

    if ($id <= 0 || ($action !== "update" && $action !== "delete")) {
        http_response_code(400);
        echo "Parameter tidak valid";
        exit();
    }

    if ($action === "delete") {
        $stmt = $conn->prepare("DELETE FROM data_ph WHERE id = ?");
        $stmt->bind_param("i", $id);
        if ($stmt->execute()) {
            echo "OK";
        } else {
            http_response_code(500);
            echo "Gagal menghapus";
        }
        $stmt->close();
        exit();
    }

    if ($action === "update") {
        $ph = floatval($_POST["ph"] ?? 0);
        $kelayakan = ($ph >= 6.5 && $ph <= 8.5) ? "Layak" : "Tidak Layak";

        $stmt = $conn->prepare("UPDATE data_ph SET ph = ?, kelayakan = ? WHERE id = ?");
        $stmt->bind_param("dsi", $ph, $kelayakan, $id);
        if ($stmt->execute()) {
            echo "OK";
        } else {
            http_response_code(500);
            echo "Gagal mengupdate";
        }
        $stmt->close();
        exit();
    }
}

http_response_code(405);
echo "Metode tidak diizinkan";
?>


