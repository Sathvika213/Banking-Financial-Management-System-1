package com.wipro.banking;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity @Table(name="customers")
class Customer {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) Long id;
 @Column(nullable=false) String fullName;
 @Column(nullable=false,unique=true) String email;
 @Column(nullable=false) String password;
 @Column(nullable=false) String role="CUSTOMER";
 protected Customer(){}
 Customer(String name,String email,String password){this.fullName=name;this.email=email;this.password=password;this.role="CUSTOMER";}
}
@Entity @Table(name="bank_accounts")
class BankAccount {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) Long id;
 @Column(nullable=false,unique=true) String accountNumber;
 @Column(nullable=false) String accountHolder;
 @Column(nullable=false) String accountType;
 @Column(nullable=false,precision=19,scale=2) BigDecimal balance=BigDecimal.ZERO;
 @Column(nullable=false) String status="ACTIVE";
 @Column(nullable=false) String ownerEmail;
 @Version Long version;
 protected BankAccount(){}
 BankAccount(String no,String holder,String type,BigDecimal amount,String owner){accountNumber=no;accountHolder=holder;accountType=type;balance=amount;ownerEmail=owner;}
}
@Entity @Table(name="bank_transactions")
class BankTransaction {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) Long id;
 @Column(nullable=false,unique=true) String reference;
 @Column(nullable=false) String type;
 String fromAccount; String toAccount;
 @Column(nullable=false,precision=19,scale=2) BigDecimal amount;
 String description;
 @Column(nullable=false) String ownerEmail;
 LocalDateTime createdAt=LocalDateTime.now();
 protected BankTransaction(){}
 BankTransaction(String ref,String type,String from,String to,BigDecimal amount,String desc,String owner){reference=ref;this.type=type;fromAccount=from;toAccount=to;this.amount=amount;description=desc;ownerEmail=owner;}
}
@Entity @Table(name="beneficiaries")
class Beneficiary {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) Long id;
 String name; String accountNumber; String bankName; String ownerEmail;
 protected Beneficiary(){}
 Beneficiary(String n,String a,String b,String owner){name=n;accountNumber=a;bankName=b;ownerEmail=owner;}
}
