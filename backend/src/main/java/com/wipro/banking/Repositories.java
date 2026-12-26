package com.wipro.banking;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.*;
interface CustomerRepository extends JpaRepository<Customer,Long>{Optional<Customer> findByEmail(String email);}
interface AccountRepository extends JpaRepository<BankAccount,Long>{Optional<BankAccount> findByAccountNumber(String n); List<BankAccount> findByOwnerEmailOrderByIdAsc(String email); Optional<BankAccount> findByIdAndOwnerEmail(Long id,String email);}
interface TransactionRepository extends JpaRepository<BankTransaction,Long>{List<BankTransaction> findTop100ByOwnerEmailOrderByCreatedAtDesc(String email);}
interface BeneficiaryRepository extends JpaRepository<Beneficiary,Long>{List<Beneficiary> findByOwnerEmail(String email); Optional<Beneficiary> findByIdAndOwnerEmail(Long id,String email);}
