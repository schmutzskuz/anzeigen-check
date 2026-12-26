<?php
// Vollvergleich aus M2.18. Nur für die getrennte Steuerung und synthetische Tests.
declare(strict_types=1);
if (PHP_SAPI !== 'cli') exit(2);
const PK = ['ads'=>1, 'ad_images'=>1, 'ad_words'=>2, 'ad_sentences'=>3, 'market_reports'=>3,
    'feedback'=>1, 'general_feedback'=>1, 'testers'=>1, 'rate_limit'=>2];
const AUTO = ['ads','ad_images','feedback','general_feedback','testers'];

function muss(bool $ok, string $test): void {
    if (!$ok) throw new LogicException($test);
}
function stand(PDO $db, ?callable $snapshot = null): array {
    $db->exec('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
    $db->exec('START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY');
    if ($snapshot) $snapshot();
    $daten = [];
    foreach (PK as $t => $breite) {
        $daten[$t] = [];
        foreach ($db->query("SELECT * FROM $t ORDER BY " . implode(',', range(1, $breite))) as $row) {
            // PHP-Serialisierung nur im Arbeitsspeicher. Enthält auch Nullwerte und Binärdaten.
            $key = serialize(array_slice($row, 0, $breite));
            $daten[$t][$key] = $row;
        }
    }
    $db->commit();
    return $daten;
}
function folge(PDO $db): array {
    return $db->query("SELECT TABLE_NAME,AUTO_INCREMENT FROM information_schema.TABLES
        WHERE TABLE_SCHEMA=DATABASE() AND AUTO_INCREMENT IS NOT NULL ORDER BY TABLE_NAME")
        ->fetchAll(PDO::FETCH_KEY_PAIR);
}
function pruefe(PDO $db): void {
    foreach (['ad_images','ad_words'] as $t) {
        muss(!$db->query("SELECT 1 FROM $t c LEFT JOIN ads a ON a.id=c.ad_ref WHERE a.id IS NULL LIMIT 1")->fetchColumn(), 'Verwaist');
    }
}
function gleichziehen(PDO $von, PDO $nach, bool $final, ?callable $snapshot = null, ?callable $probe = null): array {
    $a = stand($von, $snapshot);
    $b = stand($nach);
    $n = ['neu'=>0,'aktualisiert'=>0,'entfernt'=>0];
    $nach->beginTransaction();
    try {
        // Entfernte Kinder zuerst, dann Eltern. Bei Rückübertragung bleiben alte IDs erhalten.
        foreach (array_reverse(PK) as $t => $breite) {
            foreach (array_diff_key($b[$t], $a[$t]) as $alt) {
                $pk = array_slice($alt, 0, $breite);
                $wo = implode(' AND ', array_map(fn($k) => "`$k`=?", array_keys($pk)));
                $q = $nach->prepare("DELETE FROM $t WHERE $wo");
                $q->execute(array_values($pk));
                muss($q->rowCount() === 1, 'Fehlende Zeile');
                $n['entfernt']++;
            }
        }
        foreach (PK as $t => $breite) {
            foreach ($a[$t] as $key => $row) {
                $alt = $b[$t][$key] ?? null;
                if ($alt === $row) continue;
                $werte = array_values($row);
                if ($alt === null) {
                    $q = $nach->prepare("INSERT INTO $t VALUES (" . implode(',', array_fill(0, count($row), '?')) . ')');
                    $n['neu']++;
                } else {
                    $felder = array_map(fn($k) => "`$k`=?", array_keys($row));
                    $set = implode(',', array_slice($felder, $breite));
                    $wo = implode(' AND ', array_slice($felder, 0, $breite));
                    $q = $nach->prepare("UPDATE $t SET $set WHERE $wo");
                    $werte = array_merge(array_slice($werte, $breite), array_slice($werte, 0, $breite));
                    $n['aktualisiert']++;
                }
                $q->execute($werte);
                muss($q->rowCount() === 1, 'Schreibfehler');
            }
        }
        if ($probe) $probe('vorCommit');
        $nach->commit();
        if ($probe) $probe('nachCommit');
    } catch (Throwable $e) {
        if ($nach->inTransaction()) $nach->rollBack();
        throw $e;
    }
    if ($final) {
        // DDL impliziert Commit. Nur im gesperrten Ziel und nie Zähler zurücksetzen.
        $soll = folge($von);
        $ist = folge($nach);
        muss(count($soll) === count(AUTO), 'Sequenzen');
        foreach (AUTO as $t) {
            muss(ctype_digit($soll[$t]) && isset($ist[$t]), 'Sequenzwert');
            if ($ist[$t] !== $soll[$t]) {
                muss((int)$ist[$t] < (int)$soll[$t] && (int)$soll[$t] < PHP_INT_MAX, 'Sequenz zu hoch');
                $nach->exec("ALTER TABLE $t AUTO_INCREMENT=" . $soll[$t]);
            }
        }
        muss(folge($nach) === $soll, 'Folgewerte');
        muss(stand($von) === $a, 'Späte Änderung');
    }
    muss(stand($nach) === $a, 'Vollvergleich');
    pruefe($nach);
    return $n;
}
