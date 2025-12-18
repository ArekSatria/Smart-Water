<?php
$conn = new mysqli("localhost", "root", "", "monitoring_air");


$ph = $_GET['ph'];
$kelayakan = ($ph >= 6.5 && $ph <= 8.5) ? "Layak" : "Tidak Layak";


$conn->query("INSERT INTO data_ph (ph, kelayakan) VALUES ('$ph', '$kelayakan')");


echo "OK";
?>