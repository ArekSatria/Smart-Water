<?php
$conn = new mysqli("localhost", "root", "", "monitoring_air");


if (isset($_GET['history'])) {
$limit = isset($_GET['limit']) ? intval($_GET['limit']) : 50;
if ($limit <= 0) $limit = 50;
$res = $conn->query("SELECT * FROM data_ph ORDER BY id DESC LIMIT $limit");
$data = [];
while ($row = $res->fetch_assoc()) {
$data[] = $row;
}
echo json_encode($data);
exit();
}


$res = $conn->query("SELECT * FROM data_ph ORDER BY id DESC LIMIT 1");
echo json_encode($res->fetch_assoc());
?>